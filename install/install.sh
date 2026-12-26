#!/bin/bash

# -----------------------------------------------------------------------------
# File        : ctlabs-terraform/lpic2/ppvm.sh
# Description : Post-Provisioning Script for centos 9 vm's
# -----------------------------------------------------------------------------

# -----------------------------------------------------------------------------
# COMMANDS
# -----------------------------------------------------------------------------
#
CP=/usr/bin/cp
LN=/usr/bin/ln
MV=/usr/bin/mv
GEM=/usr/bin/gem
GIT=/usr/bin/git
PIP=/usr/bin/pip3
DNF=/usr/bin/dnf
SED=/usr/bin/sed
BASH=/bin/bash
GREP=/usr/bin/egrep
ECHO=/usr/bin/echo
CURL=/usr/bin/curl
SCTL=/usr/bin/systemctl
MAKE=/usr/bin/make
CHMOD=/usr/bin/chmod
MKDIR=/usr/bin/mkdir
PYTHON=/usr/bin/python3
DOCKER=/usr/bin/docker
TOUCH=/usr/bin/touch
BASE64=/usr/bin/base64
OPENSSL=/usr/bin/openssl
MODPROBE=/usr/sbin/modprobe
SYSTEMCTL=/usr/bin/systemctl


# -----------------------------------------------------------------------------
# GLOBALS
# -----------------------------------------------------------------------------
#
LAB="lpic2.c9"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

PKGS=(
  'lvm2'
  'tmux'
  'vim'
  'git'
  'git-lfs'
  'graphviz'
  'pandoc'
  'weasyprint'
  'epel-release'
  'htop'
  'ruby'
  'irb'
  'openssl'
  'podman-docker'
  'wireshark-cli'
  'tcpdump'
  'nc'
  'perf'
  'bpftrace'
  "kernel-modules-extra-$(uname -r)"
  'python3-pip'
  'ipvsadm'
  'qemu-img'
  'qemu-kvm'
  'genisoimage'
  'packer' # HashiCorp repo added in packages() below. NOTE: cracklib-packer
           # (unrelated password-dictionary tool, present by default) is
           # symlinked at /usr/sbin/packer and shadows this one in PATH order
           # -- scripts must call /usr/bin/packer explicitly, never bare `packer`.
  'cloud-utils-growpart'
  'make'
  'gcc'
  'g++'
  'ruby-devel'
  'redhat-rpm-config'
)

GEMS=(
  'webrick'
  'sinatra'
  'rackup'
  'faye-websocket'
  'puma'
  # recordings_controller.rb uses Zip::File -> the `rubyzip` gem. The legacy
  # `zip` gem (rubyzip2) is a DIFFERENT library: it defines top-level
  # `ZipFile`, not `Zip::File`, so requiring it gets as far as the first
  # zip call and dies with "uninitialized constant Zip::File".
  'rubyzip'
)

CTIMGS=(
  "${HOME}/ctlabs/images/centos/c9"
  "${HOME}/ctlabs/images/debian/d12"
  "${HOME}/ctlabs/images/kali"
  "${HOME}/ctlabs/images/parrot"
)

BASHRC_KALI="https://raw.githubusercontent.com/oxdeca/ctlabs/refs/heads/main/install/bashrc.kali"
TMUX_CONF="https://raw.githubusercontent.com/oxdeca/ctlabs/refs/heads/main/install/tmux.conf"

# -----------------------------------------------------------------------------
# FUNCTIONS
# -----------------------------------------------------------------------------
#
os_update() {
  ${DNF} -y update > /dev/null 2>&1
}

nodocs() {
  if ! ${GREP} -iq "^tsflags=.*nodocs" /etc/yum.conf; then
    ${ECHO} "tsflags=nodocs" >> /etc/yum.conf
  fi
}

kmods() {
  ${ECHO} openvswitch > /etc/modules-load.d/ctlabs.conf
  ${MODPROBE} openvswitch
}

packages() {
  # Install EPEL first so subsequent packages from EPEL can be resolved
  ${DNF} -y install epel-release > /dev/null 2>&1

  # HashiCorp repo for packer (used by images/qemu/win/* Packer builds).
  # dnf-plugins-core provides config-manager -- not guaranteed present on a
  # minimal install, so make sure it's there before relying on it.
  ${DNF} -y install dnf-plugins-core > /dev/null 2>&1
  ${DNF} config-manager --add-repo https://rpm.releases.hashicorp.com/RHEL/hashicorp.repo > /dev/null 2>&1

  # Install all other packages in one batch for speed
  ${DNF} -y install "${PKGS[@]}" > /dev/null 2>&1

  ${TOUCH} /etc/containers/nodocker
  ${GEM} install --no-document "${GEMS[@]}" > /dev/null 2>&1

  if [ ! -x /usr/local/bin/d2 ]; then
    ${CURL} -fsSL https://d2lang.com/install.sh | sh -s -- --prefix=/usr/local > /dev/null 2>&1
  fi
  ${PIP} install -q edge-tts > /dev/null 2>&1 || true

  # Local open-source Kokoro-82M neural TTS (24 kHz ONNX, Apache-2.0)
  ${DNF} install -y -q python3.12 > /dev/null 2>&1 || true
  if command -v python3.12 >/dev/null 2>&1; then
    ${MKDIR} -p /opt/kokoro-tts/models
    [ -x /opt/kokoro-tts/venv/bin/python ] || python3.12 -m venv /opt/kokoro-tts/venv
    /opt/kokoro-tts/venv/bin/pip install -q kokoro-onnx > /dev/null 2>&1 || true
    KOKORO_BASE="https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"
    [ -s /opt/kokoro-tts/models/kokoro-v1.0.onnx ] || ${CURL} -fsSL "${KOKORO_BASE}/kokoro-v1.0.onnx" -o /opt/kokoro-tts/models/kokoro-v1.0.onnx || true
    [ -s /opt/kokoro-tts/models/voices-v1.0.bin ] || ${CURL} -fsSL "${KOKORO_BASE}/voices-v1.0.bin" -o /opt/kokoro-tts/models/voices-v1.0.bin || true
  fi
}

config() {
  ${MKDIR} -vp /etc/ansible/facts.d > /dev/null 2>&1

  ${ECHO} '
  alias vi="/usr/bin/vim"
  alias pva=". ~/virtenv/bin/activate"
  alias pve="deactivate"
  alias kubectl="/usr/bin/k3s kubectl"
  alias crictl="/usr/bin/k3s crictl"
  alias ctr="/usr/bin/k3s ctr"
  alias kc=kubectl

  function enter() {
    docker exec -it -w ~/ ${1} bash
  }
  ' > /etc/profile.d/bashrc_ctlabs.sh

  ${CURL} -skL "${BASHRC_KALI}" -o /etc/profile.d/bashrc_kali.sh
  ${ECHO} "set paste" >> /etc/vimrc
}

services() {
  local services=('firewalld.service')

  local service
  for service in "${services[@]}"; do
    if ${SCTL} list-unit-files "${service}" > /dev/null 2>&1; then
      ${SCTL} disable --now "${service}" > /dev/null 2>&1
    fi
  done
}

tmux() {
  ${CURL} -skL "${TMUX_CONF}" -o /etc/tmux.conf
}

ansible() {
  ${PYTHON} -mpip install pip --upgrade -q > /dev/null 2>&1
  ${PYTHON} -m venv ~/virtenv > /dev/null 2>&1
  . ~/virtenv/bin/activate
  python -mpip install pip --upgrade -q > /dev/null 2>&1
  python -mpip install ansible -q > /dev/null 2>&1
}

clone_repo() {
  if [ ! -d "./ctlabs" ]; then
    ${GIT} clone https://github.com/oxdeca/ctlabs 
  fi
  if [ ! -d "./ctlabs-ansible" ]; then
    ${GIT} clone https://github.com/oxdeca/ctlabs-ansible
  fi
  if [ ! -d "./ctlabs-terraform" ]; then
    ${GIT} clone https://github.com/oxdeca/ctlabs-terraform
  fi
  
  if [ ! -d "/srv/ctlabs-server/public" ]; then
    ${MKDIR} -vp /srv/ctlabs-server/public/ > /dev/null 2>&1
  fi
  ${LN} -svfn "${HOME}/ctlabs/ctlabs/js/"               /srv/ctlabs-server/public/js        > /dev/null 2>&1
  ${LN} -svfn "${HOME}/ctlabs/ctlabs/css/"              /srv/ctlabs-server/public/css       > /dev/null 2>&1
  ${LN} -svfn "${HOME}/ctlabs/ctlabs/assets/net-icons/" /srv/ctlabs-server/public/net-icons > /dev/null 2>&1
  ${LN} -svfn "${HOME}/ctlabs/ctlabs/assets/gv-icons/"  /srv/ctlabs-server/public/gv-icons  > /dev/null 2>&1
  
  # Update the service file dynamically
  ${SED} -i "s|WorkingDirectory=.*|WorkingDirectory=${HOME}/ctlabs/ctlabs|" ctlabs/ctlabs/ctlabs-server.service
  ${SED} -i "s|ExecStart=.*|ExecStart=${HOME}/ctlabs/ctlabs/server.rb|"     ctlabs/ctlabs/ctlabs-server.service

  ${CP} ctlabs/ctlabs/ctlabs-server.service /etc/systemd/system/
  ${SYSTEMCTL} daemon-reload
  ${SYSTEMCTL} enable --now ctlabs-server.service > /dev/null 2>&1
}

ctimages() {
  for d in "${CTIMGS[@]}"; do
    (cd "${d}" && ${MAKE} -s)
  done
}

selinux() {
  setenforce permissive > /dev/null 2>&1
  ${SED} -ri 's@(SELINUX=).*@\1permissive@' /etc/selinux/config
}

set_password() {
  PASS=$(${OPENSSL} rand -base64 12)
  HASH=$(${OPENSSL} passwd -6 "${PASS}")
  AUTH_DIR="${HOME}/.ctlabs-server"
  AUTH_FILE="${AUTH_DIR}/auth"

  ${MKDIR} -p "${AUTH_DIR}" > /dev/null 2>&1
  ${CHMOD} 700 "${AUTH_DIR}" > /dev/null 2>&1
  ${ECHO} "ctlabs:${HASH}" > "${AUTH_FILE}"
  ${CHMOD} 600 "${AUTH_FILE}" > /dev/null 2>&1
}

status_check() {                                                                                                                            
  echo -e "${BLUE}Performing final status checks...${NC}"                                                                                   
                                                                                                                                            
  # Get primary IP address                                                                                                                  
  HOSTIPS=$(hostname -I)
                                                                                                                                            
  # Wait for service to initialize                                                                                                          
  echo -ne "Waiting for ctlabs-server to start..."                                                                                          
  for i in {1..30}; do                                                                                                                      
    for ip in ${HOSTIPS}; do                                                                                                                
      URL="https://${ip}:4567"                                                                                                              
      if ${CURL} -sk --connect-timeout 3 "${URL}" > /dev/null; then                                                                                             
        echo -e " ${GREEN}UP${NC}"                                                                                                          
        echo -e "\n${GREEN}=============================================================================${NC}"                              
        echo -e "${GREEN}CTLABS DEPLOYMENT SUCCESSFUL${NC}"                                                                                 
        echo -e "${GREEN}=============================================================================${NC}"                                
        echo -e "Web UI is ready at: ${CYAN}${URL}${NC}"                                                                                    
        echo -e "Default user      : ${CYAN}ctlabs${NC}"                                                                                    
        echo -e "Password          : ${CYAN}${PASS}${NC}"                                                                                   
        echo -e "\n${YELLOW}Note: Container images are being built in the background.${NC}"                                                 
        echo -e "${GREEN}=============================================================================${NC}"                                
        return 0                                                                                                                            
      fi                                                                                                                                    
    done                                                                                                                                    
    echo -ne "."                                                                                                                            
    sleep 2                                                                                                                                 
  done                                                                                                                                      
                                                                                                                                            
  echo -e " ${RED}TIMED OUT${NC}"                                                                                                           
  echo -e "${YELLOW}Warning: The service didn't respond within 60s. Check 'systemctl status ctlabs-server'${NC}"                            
  echo -e "Once running, access it at: ${CYAN}${URL}${NC}"                                                                                  
}

run_task() {
  local msg=$1
  shift
  printf "${BLUE}%-50s${NC} " "${msg}..."
  printf "[|]"
  "$@" > /dev/null 2>&1 &
  local pid=$!
  local spin='|/-\'
  local i=0
  while kill -0 $pid 2>/dev/null; do
    printf "\b\b%s]" "${spin:$i:1}"
    i=$(( (i+1) % 4 ))
    sleep 0.1
  done
  wait $pid
  local res=$?
  if [ $res -eq 0 ]; then
    printf "\b\b\b[  ${GREEN}OK${NC}  ]\n"
  else
    printf "\b\b\b[ ${RED}FAIL${NC} ]\n"
    return $res
  fi
}

# -----------------------------------------------------------------------------
# MAIN
# -----------------------------------------------------------------------------
#
echo -e "${CYAN}Starting CTLABS Deployment...${NC}"
run_task "Configuring SELinux" selinux
run_task "Configuring system" config
run_task "Configuring tmux" tmux
run_task "Disable mandb" nodocs
run_task "Updating OS" os_update
run_task "Autoload kernel modules" kmods
run_task "Installing packages" packages
run_task "Configuring services" services
run_task "Cloning repositories" clone_repo
set_password
printf "${BLUE}%-50s${NC} " "Building container images (background)..."
ctimages > /tmp/ctlabs-images.log 2>&1 &
printf "[  ${GREEN}OK${NC}  ]\n"
status_check
