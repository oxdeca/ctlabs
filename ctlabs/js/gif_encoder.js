/**
 * Lightweight pure-JS GIF89a encoder with median-cut 255-color quantization,
 * RGB555 delta transparency + dirty-rect cropping, and LZW compression.
 * Zero external dependencies.
 */
(function (global) {
  'use strict';

  const TRANSPARENT_INDEX = 255;
  const MAX_COLORS = 255;

  function ByteStream() {
    this.chunks = [];
    this.buf = new Uint8Array(65536);
    this.pos = 0;
  }

  ByteStream.prototype.writeByte = function (b) {
    if (this.pos >= this.buf.length) {
      this.chunks.push(this.buf);
      this.buf = new Uint8Array(65536);
      this.pos = 0;
    }
    this.buf[this.pos++] = b & 0xff;
  };

  ByteStream.prototype.writeBytes = function (arr) {
    for (let i = 0; i < arr.length; i++) this.writeByte(arr[i]);
  };

  ByteStream.prototype.writeASCII = function (str) {
    for (let i = 0; i < str.length; i++) this.writeByte(str.charCodeAt(i));
  };

  ByteStream.prototype.writeU16 = function (v) {
    this.writeByte(v & 0xff);
    this.writeByte((v >> 8) & 0xff);
  };

  ByteStream.prototype.toUint8Array = function () {
    let total = this.pos;
    for (let i = 0; i < this.chunks.length; i++) total += this.chunks[i].length;
    const out = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      out.set(this.chunks[i], offset);
      offset += this.chunks[i].length;
    }
    out.set(this.buf.subarray(0, this.pos), offset);
    return out;
  };

  function buildPaletteFromSamples(samples) {
    if (!samples || samples.length === 0) {
      return new Uint8Array(256 * 3);
    }

    const boxes = [samples];
    while (boxes.length < MAX_COLORS) {
      let bestIdx = -1;
      let bestScore = -1;
      let bestChan = 0;
      for (let b = 0; b < boxes.length; b++) {
        const box = boxes[b];
        if (box.length < 2) continue;
        let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
        for (let i = 0; i < box.length; i++) {
          const p = box[i];
          if (p[0] < minR) minR = p[0]; if (p[0] > maxR) maxR = p[0];
          if (p[1] < minG) minG = p[1]; if (p[1] > maxG) maxG = p[1];
          if (p[2] < minB) minB = p[2]; if (p[2] > maxB) maxB = p[2];
        }
        const rR = maxR - minR;
        const rG = maxG - minG;
        const rB = maxB - minB;
        const maxRange = Math.max(rR, rG, rB);
        if (maxRange === 0) continue;
        const score = maxRange * Math.sqrt(box.length);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = b;
          bestChan = (rG >= rR && rG >= rB) ? 1 : (rB >= rR && rB >= rG ? 2 : 0);
        }
      }
      if (bestIdx === -1) break;
      const target = boxes[bestIdx];
      target.sort((a, b) => a[bestChan] - b[bestChan]);
      const mid = target.length >> 1;
      boxes.splice(bestIdx, 1, target.slice(0, mid), target.slice(mid));
    }

    const palette = new Uint8Array(256 * 3);
    let pIdx = 0;
    for (let b = 0; b < boxes.length && pIdx < MAX_COLORS; b++) {
      const box = boxes[b];
      let sr = 0, sg = 0, sb = 0;
      for (let i = 0; i < box.length; i++) {
        sr += box[i][0];
        sg += box[i][1];
        sb += box[i][2];
      }
      const len = box.length || 1;
      palette[pIdx * 3] = Math.round(sr / len);
      palette[pIdx * 3 + 1] = Math.round(sg / len);
      palette[pIdx * 3 + 2] = Math.round(sb / len);
      pIdx++;
    }
    // If the frame was sparse/solid, fill remaining slots with a uniform RGB grid
    if (pIdx < MAX_COLORS) {
      for (let r = 0; r < 6 && pIdx < MAX_COLORS; r++) {
        for (let g = 0; g < 6 && pIdx < MAX_COLORS; g++) {
          for (let b = 0; b < 6 && pIdx < MAX_COLORS; b++) {
            palette[pIdx * 3] = r * 51;
            palette[pIdx * 3 + 1] = g * 51;
            palette[pIdx * 3 + 2] = b * 51;
            pIdx++;
          }
        }
      }
    }
    return palette;
  }

  // Build a 255-color palette (+ index 255 reserved for transparency) via median cut
  function buildPalette(rgba, pixelCount) {
    const stride = Math.max(1, Math.floor(pixelCount / 16384));
    const samples = [];
    for (let i = 0; i < pixelCount; i += stride) {
      const off = i * 4;
      samples.push([rgba[off], rgba[off + 1], rgba[off + 2]]);
    }
    return buildPaletteFromSamples(samples);
  }

  function lookupColorWithDist(r, g, b, palette, lut, key) {
    let idx = lut[key];
    if (idx !== -1) return { idx, dist: 0 };
    let bestDist = 0x7fffffff;
    let bestIdx = 0;
    for (let p = 0; p < MAX_COLORS; p++) {
      const po = p * 3;
      const dr = r - palette[po];
      const dg = g - palette[po + 1];
      const db = b - palette[po + 2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = p;
        if (dist === 0) break;
      }
    }
    lut[key] = bestIdx;
    return { idx: bestIdx, dist: bestDist };
  }

  function lookupColor(r, g, b, palette, lut, key) {
    let idx = lut[key];
    if (idx !== -1) return idx;
    let bestDist = 0x7fffffff;
    let bestIdx = 0;
    for (let p = 0; p < MAX_COLORS; p++) {
      const po = p * 3;
      const dr = r - palette[po];
      const dg = g - palette[po + 1];
      const db = b - palette[po + 2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = p;
        if (dist === 0) break;
      }
    }
    lut[key] = bestIdx;
    return bestIdx;
  }

  function writeLZW(stream, indexed, length, minCodeSize, htab, codetab) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    const HSIZE = 5003;

    let nBits = minCodeSize + 1;
    let maxCode = (1 << nBits) - 1;
    let freeEnt = eoiCode + 1;

    let curAccum = 0;
    let curBits = 0;
    const subBuf = new Uint8Array(256);
    let subLen = 0;

    function flushSub() {
      if (subLen > 0) {
        stream.writeByte(subLen);
        for (let i = 0; i < subLen; i++) stream.writeByte(subBuf[i]);
        subLen = 0;
      }
    }

    function outputCode(code) {
      curAccum |= (code << curBits);
      curBits += nBits;
      while (curBits >= 8) {
        subBuf[subLen++] = curAccum & 0xff;
        if (subLen >= 254) flushSub();
        curAccum >>= 8;
        curBits -= 8;
      }
      if (freeEnt > maxCode && nBits < 12) {
        nBits++;
        maxCode = (1 << nBits) - 1;
      }
    }

    function clearTable() {
      outputCode(clearCode);
      htab.fill(-1);
      freeEnt = eoiCode + 1;
      nBits = minCodeSize + 1;
      maxCode = (1 << nBits) - 1;
    }

    stream.writeByte(minCodeSize);
    clearTable();

    let ent = indexed[0];
    for (let i = 1; i < length; i++) {
      const c = indexed[i];
      const fcode = (c << 12) | ent;
      let h = (c << 4) ^ ent;
      if (htab[h] === fcode) {
        ent = codetab[h];
        continue;
      }
      if (htab[h] >= 0) {
        const disp = h === 0 ? 1 : HSIZE - h;
        let found = false;
        while (true) {
          h -= disp;
          if (h < 0) h += HSIZE;
          if (htab[h] === fcode) {
            ent = codetab[h];
            found = true;
            break;
          }
          if (htab[h] < 0) break;
        }
        if (found) continue;
      }

      outputCode(ent);
      ent = c;

      if (freeEnt < 4096) {
        codetab[h] = freeEnt++;
        htab[h] = fcode;
      } else {
        clearTable();
      }
    }

    outputCode(ent);
    outputCode(eoiCode);
    if (curBits > 0) {
      subBuf[subLen++] = curAccum & 0xff;
    }
    flushSub();
    stream.writeByte(0); // Block terminator
  }

  function GifEncoder(width, height, loopCount) {
    this.width = width;
    this.height = height;
    this.stream = new ByteStream();
    this.started = false;
    this.loopCount = typeof loopCount === 'number' ? loopCount : 0;
    this.palette = null;
    this.lut = new Int16Array(32768);
    this.lut.fill(-1);
    const pixelCount = width * height;
    this.prevKeys = new Uint16Array(pixelCount);
    this.frameBuf = new Uint8Array(pixelCount);
    this.cropBuf = new Uint8Array(pixelCount);
    this.htab = new Int32Array(5003);
    this.codetab = new Int32Array(5003);
    this.hasPrev = false;
  }

  GifEncoder.prototype.writeHeader = function (palette) {
    const s = this.stream;
    s.writeASCII('GIF89a');
    s.writeU16(this.width);
    s.writeU16(this.height);
    // Packed: global color table (1), 8-bit color res (7 << 4), unsorted (0), 256 colors (7) => 0xf7
    s.writeByte(0xf7);
    s.writeByte(0); // Background color index
    s.writeByte(0); // Pixel aspect ratio
    s.writeBytes(palette || new Uint8Array(256 * 3));

    // Netscape 2.0 Application Extension for looping
    s.writeByte(0x21);
    s.writeByte(0xff);
    s.writeByte(11);
    s.writeASCII('NETSCAPE2.0');
    s.writeByte(3);
    s.writeByte(1);
    s.writeU16(this.loopCount);
    s.writeByte(0);
    this.started = true;
  };

  GifEncoder.prototype.addFrame = function (rgba, delayCs) {
    const w = this.width;
    const h = this.height;
    const pixelCount = w * h;
    if (!this.palette) {
      this.palette = buildPalette(rgba, pixelCount);
    }
    if (!this.started) this.writeHeader(this.palette);

    const s = this.stream;
    const delay = Math.max(2, Math.round(delayCs || 10));

    if (!this.hasPrev) {
      // First frame: encode full opaque frame
      for (let i = 0; i < pixelCount; i++) {
        const off = i * 4;
        const r = rgba[off];
        const g = rgba[off + 1];
        const b = rgba[off + 2];
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        this.prevKeys[i] = key;
        this.frameBuf[i] = lookupColor(r, g, b, this.palette, this.lut, key);
      }
      this.hasPrev = true;

      s.writeByte(0x21);
      s.writeByte(0xf9);
      s.writeByte(4);
      s.writeByte(0x04); // Disposal 1 (do not dispose), no transparency
      s.writeU16(delay);
      s.writeByte(0);
      s.writeByte(0);

      s.writeByte(0x2c);
      s.writeU16(0);
      s.writeU16(0);
      s.writeU16(w);
      s.writeU16(h);
      s.writeByte(0x00);

      writeLZW(s, this.frameBuf, pixelCount, 8, this.htab, this.codetab);
      return;
    }

    // Subsequent frames: compute dirty bounding box + check if new colors need a Local Color Table
    let minX = w, minY = h, maxX = -1, maxY = -1;
    let useLocalTable = false;
    let changedCount = 0;
    let idx = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++, idx++) {
        const off = idx * 4;
        const r = rgba[off];
        const g = rgba[off + 1];
        const b = rgba[off + 2];
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        if (key === this.prevKeys[idx]) {
          this.frameBuf[idx] = TRANSPARENT_INDEX;
        } else {
          this.prevKeys[idx] = key;
          changedCount++;
          if (!useLocalTable) {
            const res = lookupColorWithDist(r, g, b, this.palette, this.lut, key);
            if (res.dist > 300) {
              useLocalTable = true;
              this.frameBuf[idx] = 0;
            } else {
              this.frameBuf[idx] = res.idx;
            }
          } else {
            this.frameBuf[idx] = 0;
          }
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (useLocalTable) {
      // Build a 255-color Local Color Table dedicated ONLY to the changed pixels in this frame
      const samples = [];
      const stride = Math.max(1, Math.floor(changedCount / 16384));
      let seen = 0;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const i = y * w + x;
          if (this.frameBuf[i] === TRANSPARENT_INDEX) continue;
          if ((seen++ % stride) === 0) {
            const off = i * 4;
            samples.push([rgba[off], rgba[off + 1], rgba[off + 2]]);
          }
        }
      }
      this.palette = buildPaletteFromSamples(samples);
      this.lut.fill(-1);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const i = y * w + x;
          if (this.frameBuf[i] === TRANSPARENT_INDEX) continue;
          const off = i * 4;
          const r = rgba[off];
          const g = rgba[off + 1];
          const b = rgba[off + 2];
          this.frameBuf[i] = lookupColor(r, g, b, this.palette, this.lut, this.prevKeys[i]);
        }
      }
    }

    // Graphic Control Extension with Disposal 1 + Transparent Color (0x05)
    s.writeByte(0x21);
    s.writeByte(0xf9);
    s.writeByte(4);
    s.writeByte(0x05);
    s.writeU16(delay);
    s.writeByte(TRANSPARENT_INDEX);
    s.writeByte(0);

    if (maxX < minX) {
      // Nothing changed: emit a 1x1 transparent frame
      this.cropBuf[0] = TRANSPARENT_INDEX;
      s.writeByte(0x2c);
      s.writeU16(0);
      s.writeU16(0);
      s.writeU16(1);
      s.writeU16(1);
      s.writeByte(0x00);
      writeLZW(s, this.cropBuf, 1, 8, this.htab, this.codetab);
      return;
    }

    const rw = maxX - minX + 1;
    const rh = maxY - minY + 1;
    let outPos = 0;
    for (let y = minY; y <= maxY; y++) {
      const rowStart = y * w + minX;
      this.cropBuf.set(this.frameBuf.subarray(rowStart, rowStart + rw), outPos);
      outPos += rw;
    }

    s.writeByte(0x2c);
    s.writeU16(minX);
    s.writeU16(minY);
    s.writeU16(rw);
    s.writeU16(rh);
    if (useLocalTable) {
      s.writeByte(0x87); // Local Color Table (256 colors)
      s.writeBytes(this.palette);
    } else {
      s.writeByte(0x00);
    }

    writeLZW(s, this.cropBuf, outPos, 8, this.htab, this.codetab);
  };

  GifEncoder.prototype.finish = function () {
    if (!this.started) this.writeHeader(this.palette);
    this.stream.writeByte(0x3b); // GIF Trailer
    return this.stream.toUint8Array();
  };

  global.CtlabsGifEncoder = GifEncoder;
})(window);
