/* ============================================================================
 * CTLABS Whiteboard Animation Studio (D2 Multi-Scene + Stroke-Draw + TTS -> WebM)
 * ============================================================================ */
(function () {
  'use strict';

  const WB_TEMPLATES = {
    blank_scenes: {
      title: 'Whiteboard Explainer',
      desc: 'Minimal 2-scene starter canvas. Great for building a custom multi-scene walkthrough from scratch.',
      source: `# @scene 1 | Introduce the first component on the whiteboard.
direction: right

start: Starting Node

scenes: {
  # @scene 2 | Explain what gets added in scene 2.
  2: {
    next: Next Component
    start -> next: Connects
  }
}
`
    },

    arch_explainer: {
      title: 'System Design Architecture',
      desc: 'Layered web architecture revealed step-by-step: Clients, API Gateway, Backend API, Redis Cache, and PostgreSQL.',
      source: `# @scene 1 | Let's walk through how incoming user traffic flows through a modern web architecture.
direction: right

user: Clients {
  shape: person
}

scenes: {
  # @scene 2 | Requests first hit the API Gateway, which terminates TLS and enforces rate limits.
  2: {
    gw: API Gateway {
      icon: net:gateway
    }
    user -> gw: HTTPS
  }

  # @scene 3 | Validated requests are routed to our stateless backend services for business logic.
  3: {
    app: Application Tier {
      style.stroke-dash: 4
      api1: Backend API 1 { icon: net:server }
      api2: Backend API 2 { icon: net:server }
    }
    gw -> app.api1: gRPC
    gw -> app.api2: gRPC
  }

  # @scene 4 | Finally, services read hot data from Redis and persist transactions into PostgreSQL.
  4: {
    cache: Redis Cache {
      shape: cylinder
    }
    db: PostgreSQL {
      shape: cylinder
      icon: net:database
    }
    app.api1 -> cache: Lookup
    app.api2 -> cache: Lookup
    app.api1 -> db: Write
    app.api2 -> db: Read
  }
}
`
    },

    mixed_layouts: {
      title: 'Mixed Layouts — Write & Replication',
      desc: 'Combines grid map, hierarchical routing, cycle replica ring, and sequence flow inside one animated D2 whiteboard.',
      sketch: false,
      source: `# @scene 1 | Let's combine three complementary views on one board using a grid layout.
layout: grid {
  map: |
    routes  ring
    write   write
  |
}

routes: Write Routing {
  layout: hierarchical
  API -> A
  API -> B
  API -> C
}

scenes: {
  # @scene 2 | In the top-right panel, a cycle layout shows how storage replicas form a ring.
  2: {
    ring: Replica Ring {
      layout: cycle
      A -> B -> C -> A
    }
  }

  # @scene 3 | Along the bottom, a sequence diagram tracks a single client write to replica B.
  3: {
    write: Single Write Flow {
      layout: sequence
      API -> B: Store(key, val)
      B -> C: Replicate
    }
  }

  # @scene 4 | Once replica C acknowledges durability, replica B completes the write back to the API.
  4: {
    write: {
      C -> B: Ack
      B -> API: 200 OK
    }
  }
}
`
    },

    api_sequence: {
      title: 'API Request & Auth Sequence',
      desc: 'Step-by-step sequence diagram tracing client login, gateway validation, auth service lookup, and JWT response.',
      sketch: false,
      source: `# @scene 1 | Let's trace an authenticated API login request across four participants.
layout: sequence

client: Client { shape: person }
gw: API Gateway { icon: net:gateway }
auth: Auth Service { shape: hexagon }
db: User DB { shape: cylinder; icon: net:database }

scenes: {
  # @scene 2 | The client submits credentials over HTTPS to the API Gateway, which forwards them to the Auth Service.
  2: {
    client -> gw: POST /api/login
    gw -> auth: Verify credentials
  }

  # @scene 3 | The Auth Service queries the User Database to validate the password hash and active roles.
  3: {
    auth -> db: SELECT user_hash, roles
    db -> auth: User record
  }

  # @scene 4 | Finally, the Auth Service signs a short-lived JWT and returns 200 OK to the client.
  4: {
    auth -> gw: Signed JWT
    gw -> client: 200 OK (token)
  }
}
`
    },

    enterprise_tiers: {
      title: 'Enterprise Multi-Tier Architecture',
      desc: 'Classic enterprise topology built across 4 scenes: WAN & Firewall, DMZ Load Balancers, App Tier, and HA Databases.',
      source: `# @scene 1 | External users reach our enterprise perimeter through the WAN and edge firewall.
direction: down

wan: Internet / WAN {
  icon: net:cloud
}
fw: Edge Firewall {
  icon: net:firewall
}
wan -> fw: TLS 1.3

scenes: {
  # @scene 2 | Inspected traffic enters the DMZ where redundant load balancers terminate HTTPS.
  2: {
    dmz: DMZ Zone {
      style.stroke-dash: 4
      lb1: Edge LB 1 { icon: net:loadbalancer }
      lb2: Edge LB 2 { icon: net:loadbalancer }
    }
    fw -> dmz.lb1
    fw -> dmz.lb2
  }

  # @scene 3 | Load balancers distribute sessions across stateless servers inside the private Application Tier.
  3: {
    app: Application Tier {
      style.stroke-dash: 4
      srv1: App Server 1 { icon: net:server }
      srv2: App Server 2 { icon: net:server }
    }
    dmz.lb1 -> app.srv1
    dmz.lb2 -> app.srv2
  }

  # @scene 4 | Application servers write to the primary database, which replicates synchronously to a standby node.
  4: {
    data: Data Tier {
      style.stroke-dash: 4
      primary: Primary DB { shape: cylinder; icon: net:database }
      standby: Standby DB { shape: cylinder; icon: net:database }
      primary -> standby: Sync Replication { style.stroke-dash: 4 }
    }
    app.srv1 -> data.primary: SQL
    app.srv2 -> data.primary: SQL
  }
}
`
    },

    cloud_vpc: {
      title: 'Cloud VPC & Subnets',
      desc: 'Multi-tier Cloud VPC with Internet Gateway, Public Subnet (ALB & Bastion), Private App Subnet, and Multi-AZ Database.',
      source: `# @scene 1 | Our cloud workload lives inside an isolated VPC connected to the internet via an Internet Gateway.
direction: down

igw: Internet Gateway {
  icon: net:gateway
}
vpc: Production VPC (10.0.0.0/16) {
  style.stroke-dash: 4
}

scenes: {
  # @scene 2 | Public subnets host the Application Load Balancer and a hardened Bastion jump host.
  2: {
    vpc: {
      pub: Public Subnet (10.0.1.0/24) {
        alb: Application LB { icon: net:loadbalancer }
        bastion: Bastion Host { icon: net:host }
      }
    }
    igw -> vpc.pub.alb: HTTPS :443
  }

  # @scene 3 | Application servers run in private subnets with no direct public IP addresses.
  3: {
    vpc: {
      priv: Private App Subnet (10.0.10.0/24) {
        app1: Compute Node A { icon: net:server }
        app2: Compute Node B { icon: net:server }
      }
      pub.alb -> priv.app1
      pub.alb -> priv.app2
      pub.bastion -> priv.app1: SSH { style.stroke-dash: 4 }
    }
  }

  # @scene 4 | Isolated database subnets protect the Multi-AZ primary and replica storage nodes.
  4: {
    vpc: {
      db_sub: Data Subnet (10.0.20.0/24) {
        db_pri: Aurora Primary { shape: cylinder; icon: net:database }
        db_rep: Aurora Replica { shape: cylinder; icon: net:database }
        db_pri -> db_rep: Replicate { style.stroke-dash: 4 }
      }
      priv.app1 -> db_sub.db_pri
      priv.app2 -> db_sub.db_rep
    }
  }
}
`
    },

    k8s_traffic: {
      title: 'Kubernetes Ingress & Cluster Flow',
      desc: 'Kubernetes traffic path from external clients through Gateway API, ClusterIP Service, Pods, and Observability.',
      source: `# @scene 1 | External clients connect to the cluster using HTTPS over a standard domain name.
direction: right

client: Browser Client {
  shape: person
}

scenes: {
  # @scene 2 | The Gateway API controller receives traffic and matches HTTP routes.
  2: {
    gw: Traefik Gateway {
      icon: net:loadbalancer
    }
    client -> gw: HTTPS :443
  }

  # @scene 3 | Matched routes forward requests to a Kubernetes Service backed by healthy application pods.
  3: {
    cluster: prod Namespace {
      style.stroke-dash: 4
      svc: ClusterIP Service
      p1: App Pod 1 { icon: net:k8s_pod }
      p2: App Pod 2 { icon: net:k8s_pod }
      svc -> p1
      svc -> p2
    }
    gw -> cluster.svc: HTTPRoute
  }

  # @scene 4 | Pods store state in a backing database and ship metrics to Prometheus for autoscaling.
  4: {
    db: Managed DB { shape: cylinder; icon: net:database }
    prom: Prometheus { icon: net:server }
    cluster.p1 -> db: Queries
    cluster.p2 -> db: Queries
    cluster.p1 -> prom: /metrics { style.stroke-dash: 4 }
  }
}
`
    },

    cicd_pipeline: {
      title: 'Automated CI/CD Delivery Pipeline',
      desc: 'End-to-end delivery flow: Git Push, Build & Unit Tests, Security Scan & Registry, and Staging-to-Prod promotion.',
      source: `# @scene 1 | Every deployment begins when a developer pushes a commit or opens a pull request in Git.
direction: right

dev: Developer { shape: person }
git: Git Repository { shape: document }
dev -> git: git push

scenes: {
  # @scene 2 | The CI runner checks out the commit, builds the container image, and executes unit tests.
  2: {
    ci: CI Stage {
      style.stroke-dash: 4
      build: Build Image { shape: step }
      test: Unit Tests { shape: step }
      build -> test
    }
    git -> ci.build: Webhook
  }

  # @scene 3 | Passing artifacts undergo vulnerability scanning before being signed and pushed to the registry.
  3: {
    scan: Security Scan { shape: diamond }
    reg: Container Registry { shape: cylinder; icon: net:database }
    ci.test -> scan
    scan -> reg: Signed Image
  }

  # @scene 4 | GitOps reconciles the new digest to Staging first, then promotes cleanly into Production.
  4: {
    cd: Deployment {
      style.stroke-dash: 4
      stage: Staging { icon: net:k8s_pod }
      prod: Production { icon: net:k8s_pod }
      stage -> prod: Promote
    }
    reg -> cd.stage: Sync
  }
}
`
    },

    network_dmz: {
      title: 'Multi-Tier Network & DMZ Topology',
      desc: 'Network engineering topology: ISP WAN, Perimeter Firewall, Core Routers, Distribution Switches, and segmented VLANs.',
      source: `# @scene 1 | Traffic enters from the ISP uplink through our perimeter router and firewall.
direction: down

isp: ISP / WAN { icon: net:cloud }
rtr: Edge Router { icon: net:router }
fw: Perimeter Firewall { icon: net:firewall }
isp -> rtr -> fw

scenes: {
  # @scene 2 | Behind the firewall, core switching splits traffic into an isolated DMZ and internal LAN.
  2: {
    sw_core: Core Switch { icon: net:switch }
    fw -> sw_core: Trunk
  }

  # @scene 3 | Public-facing proxies and DNS servers live inside the restricted DMZ VLAN.
  3: {
    dmz: VLAN 10 — DMZ {
      style.stroke-dash: 4
      proxy: Reverse Proxy { icon: net:server }
      dns: Public DNS { icon: net:server }
    }
    sw_core -> dmz.proxy
    sw_core -> dmz.dns
  }

  # @scene 4 | Internal workstations and management controllers remain isolated in separate private VLANs.
  4: {
    corp: VLAN 20 — Internal {
      style.stroke-dash: 4
      sw_acc: Access Switch { icon: net:switch }
      h1: Workstation 1 { icon: net:host }
      h2: Workstation 2 { icon: net:host }
      sw_acc -> h1
      sw_acc -> h2
    }
    mgmt: VLAN 99 — Mgmt {
      style.stroke-dash: 4
      ctrl: Ansible / Vault { icon: net:server }
    }
    sw_core -> corp.sw_acc
    sw_core -> mgmt.ctrl { style.stroke-dash: 4 }
  }
}
`
    },

    microservices_kafka: {
      title: 'Event-Driven Microservices & Kafka',
      desc: 'Decoupled microservices architecture using an API Gateway, Orders & Payments services, Kafka event bus, and Notifications.',
      source: `# @scene 1 | Mobile and web clients submit orders through a unified API Gateway.
direction: right

client: Web / Mobile { shape: person }
gw: API Gateway { icon: net:gateway }
client -> gw: POST /orders

scenes: {
  # @scene 2 | The Order Service validates the request, persists the order, and emits an OrderCreated event.
  2: {
    orders: Order Service { shape: hexagon }
    order_db: Orders DB { shape: cylinder; icon: net:database }
    gw -> orders
    orders -> order_db: Save
  }

  # @scene 3 | Events flow into Apache Kafka, decoupling producers from downstream consumers.
  3: {
    kafka: Kafka Event Bus { shape: queue }
    orders -> kafka: OrderCreated
  }

  # @scene 4 | Billing, Inventory, and Notification services consume events independently at their own pace.
  4: {
    consumers: Downstream Services {
      style.stroke-dash: 4
      billing: Billing Service { shape: hexagon }
      inv: Inventory Service { shape: hexagon }
      notify: Notification Service { shape: hexagon }
    }
    kafka -> consumers.billing: Consume
    kafka -> consumers.inv: Consume
    kafka -> consumers.notify: Consume
  }
}
`
    },

    raft_consensus: {
      title: 'Distributed Consensus — Raft Protocol',
      desc: 'Visualizes Raft leader election, client writes, AppendEntries log replication, and majority quorum commit.',
      source: `# @scene 1 | In a 3-node Raft cluster, one elected Leader coordinates all state changes for the group.
direction: right

client: Client { shape: person }
cluster: Raft Cluster {
  style.stroke-dash: 4
  leader: Node 1 (Leader) { icon: net:server }
  f1: Node 2 (Follower) { icon: net:server }
  f2: Node 3 (Follower) { icon: net:server }
}

scenes: {
  # @scene 2 | The client sends a write command to the Leader, which appends the entry to its local WAL.
  2: {
    client -> cluster.leader: Write(x = 42)
    cluster: {
      wal: Leader WAL { shape: document }
      leader -> wal: Append Entry #7
    }
  }

  # @scene 3 | The Leader broadcasts AppendEntries RPCs in parallel to replicate entry 7 to both Followers.
  3: {
    cluster: {
      leader -> f1: AppendEntries(#7)
      leader -> f2: AppendEntries(#7)
    }
  }

  # @scene 4 | Once a majority quorum acknowledges persistence, the Leader commits and replies to the client.
  4: {
    cluster: {
      f1 -> leader: Ack { style.stroke-dash: 4 }
      f2 -> leader: Ack { style.stroke-dash: 4 }
    }
    cluster.leader -> client: Committed (OK)
  }
}
`
    },

    data_pipeline: {
      title: 'Real-Time Data & Analytics Pipeline',
      desc: 'Streaming analytics flow from Event Sources into Kafka, Flink Stream Processing, S3 Lakehouse, and ClickHouse BI Dashboards.',
      source: `# @scene 1 | Telemetry events arrive continuously from applications, IoT sensors, and edge gateways.
direction: right

sources: Data Sources {
  style.stroke-dash: 4
  apps: App Events { icon: net:server }
  iot: Edge Telemetry { icon: net:host }
}

scenes: {
  # @scene 2 | All raw events are ingested into Kafka topics for durable, ordered buffering.
  2: {
    kafka: Kafka Ingestion { shape: queue }
    sources.apps -> kafka
    sources.iot -> kafka
  }

  # @scene 3 | Apache Flink consumes the stream in real time to clean, enrich, and aggregate windows.
  3: {
    flink: Flink Stream Engine { shape: hexagon }
    lake: Object Storage Lake { shape: cylinder; icon: net:cloud }
    kafka -> flink: Stream
    flink -> lake: Parquet Archive { style.stroke-dash: 4 }
  }

  # @scene 4 | Aggregated metrics land in ClickHouse, powering sub-second executive and ops dashboards.
  4: {
    olap: ClickHouse OLAP { shape: cylinder; icon: net:database }
    bi: Live Dashboards { shape: document }
    flink -> olap: Real-Time Rollups
    olap -> bi: SQL Queries
  }
}
`
    },

    erd_schema: {
      title: 'Relational Database Schema (ERD)',
      desc: 'Incremental entity-relationship schema built with D2 SQL tables: Users, Orders, and Order Items with foreign keys.',
      sketch: false,
      source: `# @scene 1 | Let's design our e-commerce relational schema starting with the core users table.
direction: right

users: {
  shape: sql_table
  id: bigint { constraint: primary_key }
  email: varchar { constraint: unique }
  full_name: varchar
  created_at: timestamp
}

scenes: {
  # @scene 2 | Next we add the orders table, referencing each customer via a user_id foreign key.
  2: {
    orders: {
      shape: sql_table
      id: bigint { constraint: primary_key }
      user_id: bigint { constraint: foreign_key }
      status: varchar
      total_cents: int
    }
    orders.user_id -> users.id: N:1
  }

  # @scene 3 | Finally, order_items and products normalize line items for flexible multi-item carts.
  3: {
    order_items: {
      shape: sql_table
      id: bigint { constraint: primary_key }
      order_id: bigint { constraint: foreign_key }
      product_id: bigint { constraint: foreign_key }
      qty: int
    }
    products: {
      shape: sql_table
      id: bigint { constraint: primary_key }
      sku: varchar { constraint: unique }
      price_cents: int
    }
    order_items.order_id -> orders.id: N:1
    order_items.product_id -> products.id: N:1
  }
}
`
    },

    c4_containers: {
      title: 'C4 Container Architecture Overview',
      desc: 'C4-style system boundary walkthrough: Customer Persona, Web/Mobile Apps, API & Worker Containers, and External Systems.',
      source: `# @scene 1 | In our C4 Container view, customers interact with our platform via web and mobile clients.
direction: down

customer: Customer { shape: person }

scenes: {
  # @scene 2 | Inside the system boundary, a Single-Page App and Mobile App deliver the user experience.
  2: {
    sys: Platform System Boundary {
      style.stroke-dash: 4
      spa: Web SPA (React)
      mob: Mobile App (iOS/Android)
    }
    customer -> sys.spa: HTTPS
    customer -> sys.mob: HTTPS
  }

  # @scene 3 | Both clients call the Core API container, which delegates long-running tasks to background workers.
  3: {
    sys: {
      api: Core API (Ruby / Go) { icon: net:server }
      worker: Async Worker { shape: hexagon }
      db: Primary Database { shape: cylinder; icon: net:database }
      spa -> api: JSON / REST
      mob -> api: JSON / REST
      api -> db: Read / Write
      api -> worker: Enqueue Jobs { style.stroke-dash: 4 }
      worker -> db: Update State
    }
  }

  # @scene 4 | External integrations like Stripe payments and Email providers sit clearly outside the boundary.
  4: {
    stripe: Payment Gateway (Stripe) { icon: net:cloud }
    mail: Email Provider (SES) { icon: net:cloud }
    sys.api -> stripe: Charge API
    sys.worker -> mail: Send Receipt
  }
}
`
    },

    decision_flowchart: {
      title: 'Decision Flowchart & Routing',
      desc: 'Clean operational flowchart with Start capsule, Validation diamond, Retry/Error branch, and Success completion.',
      source: `# @scene 1 | Every incoming request enters the workflow and passes through payload validation first.
direction: down

start: Receive Request { shape: oval }
validate: Schema Valid? { shape: diamond }
start -> validate

scenes: {
  # @scene 2 | Invalid payloads are rejected immediately with a structured 400 error response.
  2: {
    reject: Return 400 Bad Request { shape: oval }
    validate -> reject: No
  }

  # @scene 3 | Valid requests check the cache before executing the heavier compute step.
  3: {
    cache_chk: Cache Hit? { shape: diamond }
    compute: Run Processing Step { shape: step }
    validate -> cache_chk: Yes
    cache_chk -> compute: Miss
  }

  # @scene 4 | Both cached and freshly computed results converge to emit metrics and return 200 OK.
  4: {
    done: Return 200 OK { shape: oval }
    cache_chk -> done: Hit
    compute -> done: Store & Reply
  }
}
`
    },

    state_machine: {
      title: 'State Transition Lifecycle (FSM)',
      desc: 'Finite state machine illustrating job/order lifecycle: Pending, Running, Retrying, Completed, and Failed states.',
      source: `# @scene 1 | A background job begins in the Pending state awaiting an available worker slot.
direction: right

pending: Pending { shape: oval }

scenes: {
  # @scene 2 | Once claimed by a worker, the job transitions into Running.
  2: {
    running: Running { shape: step }
    pending -> running: Worker Claim
  }

  # @scene 3 | Transient errors move the job to Retrying with exponential backoff before re-entering Running.
  3: {
    retrying: Retrying { shape: diamond }
    running -> retrying: Transient Error
    retrying -> running: Backoff Elapsed { style.stroke-dash: 4 }
  }

  # @scene 4 | Finally, the job reaches a terminal state — either Completed on success or Failed after max attempts.
  4: {
    completed: Completed { shape: oval }
    failed: Failed / DLQ { shape: oval }
    running -> completed: Exit 0
    retrying -> failed: Max Retries Exceeded
  }
}
`
    },

    mindmap_tree: {
      title: 'Mindmap — Topic Breakdown',
      desc: 'Left-to-right mindmap expanding a central topic across Security, Reliability, and Performance pillars.',
      source: `# @scene 1 | Let's map out the three core pillars of a production-ready platform.
direction: right

center: Platform Engineering {
  shape: oval
}

scenes: {
  # @scene 2 | First pillar: Security — built on zero-trust identity, secret rotation, and network policies.
  2: {
    sec: Security
    sec_id: Zero-Trust IAM
    sec_vault: Vault Secrets
    center -> sec
    sec -> sec_id
    sec -> sec_vault
  }

  # @scene 3 | Second pillar: Reliability — automated failover, chaos drills, and clear SLO error budgets.
  3: {
    rel: Reliability
    rel_ha: Multi-AZ Failover
    rel_slo: SLOs & Alerting
    center -> rel
    rel -> rel_ha
    rel -> rel_slo
  }

  # @scene 4 | Third pillar: Developer Velocity — self-service templates, fast CI, and golden paths.
  4: {
    devx: Developer Velocity
    devx_ci: Fast CI/CD
    devx_tpl: Golden Templates
    center -> devx
    devx -> devx_ci
    devx -> devx_tpl
  }
}
`
    },

    security_attack: {
      title: 'Autonomous AI Agent Loop',
      desc: 'Animated walkthrough of an autonomous AI agent loop: Operator Goal, Planner + LLM, Worker Probes, and SIEM Detection.',
      source: `# @scene 1 | Autonomous AI security tools start with a single high-level objective from an operator.
direction: right

goal: Operator Goal {
  shape: document
}

scenes: {
  # @scene 2 | An orchestrator agent uses an LLM to break the goal into concrete reconnaissance tasks.
  2: {
    planner: Planner Agent
    llm: Frontier LLM {
      shape: cloud
    }
    goal -> planner: Objective
    planner <-> llm: Reasoning
  }

  # @scene 3 | Worker agents probe the target network, enumerate exposed services, and collect findings.
  3: {
    worker: Execution Agent
    target: Target Network {
      icon: net:firewall
    }
    planner -> worker: Dispatch Tasks
    worker -> target: Scan & Probe
  }

  # @scene 4 | Results feed back into the loop so the agent adapts its strategy automatically, while defenders monitor alerts.
  4: {
    siem: Detection & SIEM {
      icon: net:server
    }
    target -> worker: Telemetry
    worker -> planner: Update State
    target -> siem: Anomaly Alerts
  }
}
`
    },

    before_after: {
      title: 'Before vs. After Architecture',
      desc: 'Showcases the # @clear blank-board transition: presents a coupled legacy monolith, wipes the board, and draws the modernized architecture.',
      source: `# @scene 1 | Here is our legacy architecture: every team deploys into one tightly coupled monolith sharing a single database.
direction: right

users: Users { shape: person }
mono: Legacy Monolith { icon: net:server }
db: Shared Single DB { shape: cylinder; icon: net:database }
note: Slow releases & lock contention { shape: callout }
users -> mono: All Traffic
mono -> db: Tight Coupling
mono -- note

scenes: {
  # @scene 2 | Now let's clear the board and look at the modernized target architecture with an API Gateway and dedicated services.
  2: {
    # @clear
    users: Users { shape: person }
    gw: API Gateway { icon: net:gateway }
    svc_a: Orders Service { shape: hexagon }
    svc_b: Billing Service { shape: hexagon }
    users -> gw: HTTPS
    gw -> svc_a
    gw -> svc_b
  }

  # @scene 3 | Each service owns its own datastore and communicates asynchronously over a message bus for independent deploys.
  3: {
    db_a: Orders DB { shape: cylinder; icon: net:database }
    db_b: Billing DB { shape: cylinder; icon: net:database }
    bus: Event Bus { shape: queue }
    svc_a -> db_a
    svc_b -> db_b
    svc_a -> bus -> svc_b: Async Events { style.stroke-dash: 4 }
  }
}
`
    },

    incident_timeline: {
      title: 'Incident Response & Failover Drill',
      desc: 'Operational story showing normal active-passive traffic, primary region outage alert, automated DNS failover, and post-incident recovery.',
      source: `# @scene 1 | Under normal operation, global DNS routes all production traffic to our healthy Primary region.
direction: right

dns: Global DNS { icon: net:cloud }
r1: Region A (Primary) {
  app: Web Cluster { icon: net:server }
  db: Primary DB { shape: cylinder; icon: net:database }
  app -> db
}
r2: Region B (Standby) {
  app: Warm Standby { icon: net:server }
  db: Read Replica { shape: cylinder; icon: net:database }
  app -> db
}
dns -> r1.app: 100% Traffic
r1.db -> r2.db: Replication { style.stroke-dash: 4 }

scenes: {
  # @scene 2 | Suddenly, Region A experiences a critical outage and health checks trigger PagerDuty alerts.
  2: {
    alert: Health Check Failed! { shape: callout }
    r1.app.style.stroke: "#ef4444"
    r1.app.style.stroke-width: 3
    r1.app -- alert
  }

  # @scene 3 | Automated failover promotes Region B's replica to primary and shifts Global DNS traffic within 30 seconds.
  3: {
    r2.db.style.stroke: "#10b981"
    r2.db.style.stroke-width: 3
    dns -> r2.app: Failover Traffic {
      style.stroke: "#10b981"
      style.stroke-width: 3
    }
  }

  # @scene 4 | Service is restored for users while engineers capture metrics and begin root-cause analysis.
  4: {
    post: Postmortem & Timeline { shape: document }
    r2.app -> post: Metrics & Logs { style.stroke-dash: 4 }
  }
}
`
    },

    rag_llm_pipeline: {
      title: 'LLM & RAG Retrieval Pipeline',
      desc: 'AI architecture walkthrough: Document Ingestion & Embeddings, User Query Vector Search, Context Prompting, and Grounded LLM Answer.',
      source: `# @scene 1 | In a Retrieval-Augmented Generation pipeline, knowledge documents are first chunked and converted into vector embeddings.
direction: right

docs: Knowledge Docs { shape: document }
embed: Embedding Model { shape: hexagon }
vdb: Vector Database { shape: cylinder; icon: net:database }
docs -> embed: Chunk
embed -> vdb: Store Vectors

scenes: {
  # @scene 2 | At runtime, a user submits a question which is embedded to search for top matching passages.
  2: {
    user: User Query { shape: person }
    app: RAG Orchestrator { icon: net:server }
    user -> app: Question
    app -> vdb: Top-K Similarity Search
  }

  # @scene 3 | The retrieved passages are injected alongside the question into a grounded prompt sent to the LLM.
  3: {
    llm: Foundation LLM { shape: cloud }
    vdb -> app: Top-K Context { style.stroke-dash: 4 }
    app -> llm: Prompt + Retrieved Context
  }

  # @scene 4 | The LLM synthesizes an accurate answer with source citations and streams it back to the user.
  4: {
    llm -> app: Cited Answer
    app -> user: Stream Response
  }
}
`
    },

    zero_trust_auth: {
      title: 'Zero-Trust OIDC / JWT Auth Flow',
      desc: 'Modern security architecture showing Identity Provider login, short-lived OIDC token issuance, Policy Enforcement Point, and mTLS backend.',
      source: `# @scene 1 | In a Zero-Trust architecture, no user or device is trusted by default — every session starts with strong authentication.
direction: right

user: User + Device { shape: person }
idp: Identity Provider (OIDC) { icon: net:server }
user <-> idp: MFA + Passkey

scenes: {
  # @scene 2 | After verifying identity and device posture, the IdP issues a short-lived signed JWT.
  2: {
    pep: Policy Enforcement Proxy { icon: net:firewall }
    user -> pep: Request + Bearer JWT
  }

  # @scene 3 | The proxy verifies the token signature against the IdP JWKS keys and evaluates fine-grained RBAC rules.
  3: {
    opa: Policy Engine (OPA) { shape: diamond }
    pep -> idp: Verify JWKS { style.stroke-dash: 4 }
    pep <-> opa: Allow / Deny?
  }

  # @scene 4 | Only authorized requests proceed over mutual TLS to the internal protected service.
  4: {
    svc: Protected Service { icon: net:server }
    pep -> svc: mTLS Verified {
      style.stroke: "#10b981"
      style.stroke-width: 2
    }
  }
}
`
    },

    two_col_comparison: {
      title: 'Side-by-Side Comparison Grid',
      desc: 'Two-column grid layout ideal for comparing Option A vs. Option B, trade-offs, or architectural alternatives.',
      sketch: false,
      source: `# @scene 1 | Let's compare two architectural approaches side by side using a structured grid layout.
layout: grid {
  map: |
    opt_a  opt_b
    verdict verdict
  |
}

opt_a: Option A — Synchronous REST {
  client: Caller -> api: Service: HTTP Request
  note: Simple to debug, tight coupling { shape: callout }
}

scenes: {
  # @scene 2 | On the right, Option B introduces a durable queue to decouple producers from workers.
  2: {
    opt_b: Option B — Async Event Queue {
      pub: Producer -> mq: Queue { shape: queue }
      mq -> sub: Worker
      note: Resilient under spikes, eventual consistency { shape: callout }
    }
  }

  # @scene 3 | Summarize the recommendation along the bottom banner to wrap up the comparison.
  3: {
    verdict: Recommendation {
      rec: "Use REST for interactive reads; use Queues for heavy or retryable background work" { shape: callout }
    }
  }
}
`
    }
  };

  const WB_SNIPPETS = {
    // Whiteboard Scenes & Narration
    wb_scene_continue: '__DYNAMIC_SCENE_PREV__',
    wb_scene_clear: '__DYNAMIC_SCENE_CLEAR__',
    wb_scene_from: '__DYNAMIC_SCENE_FROM__',
    wb_narration: '# @scene 1 | Explain this scene clearly for voiceover narration.',
    wb_title: `_title: "Whiteboard Title" {\n  near: top-center\n  shape: text\n  style.font-size: 22\n  style.bold: true\n}`,

    // Layouts & Direction
    wb_dir_right: 'direction: right',
    wb_dir_down: 'direction: down',
    wb_layout_grid: `layout: grid {\n  map: |\n    top_left  top_right\n    bottom    bottom\n  |\n}`,
    wb_layout_seq: `seq: Sequence Flow {\n  shape: sequence_diagram\n  client -> api: Request\n  api -> db: Query\n  db -> api: Rows\n  api -> client: 200 OK\n}`,
    wb_layout_cycle: `ring: Replica Ring {\n  layout: cycle\n  a -> b -> c -> a\n}`,
    wb_layout_hier: `tree: Routing Tree {\n  layout: hierarchical\n  parent -> child_a\n  parent -> child_b\n}`,
    wb_layout_ortho: `mesh: Network Mesh {\n  layout: orthogonal\n  a -> b\n  b -> c\n}`,

    // Shapes & Data Blocks
    wb_node: 'item: "Component Label"',
    wb_person: `user: "User / Client" {\n  shape: person\n}`,
    wb_diamond: `check: "Condition Met?" {\n  shape: diamond\n}`,
    wb_cylinder: `store: "Data Store" {\n  shape: cylinder\n}`,
    wb_queue: `mq: "Message Queue" {\n  shape: queue\n}`,
    wb_hexagon: `svc: "Microservice" {\n  shape: hexagon\n}`,
    wb_cloud: `cloud_net: "Cloud / Internet" {\n  shape: cloud\n}`,
    wb_document: `doc: "Specification" {\n  shape: document\n}`,
    wb_callout: `note: "Key takeaway callout" {\n  shape: callout\n}`,
    wb_oval: `term: "Start / End" {\n  shape: oval\n}`,
    wb_step: `proc: "Process Step" {\n  shape: step\n}`,
    wb_sql_table: `users: {\n  shape: sql_table\n  id: bigint { constraint: primary_key }\n  email: varchar { constraint: unique }\n  created_at: timestamp\n}`,
    wb_class: `Worker: {\n  shape: class\n  +id: string\n  +status: string\n  +run(job): Result\n}`,
    wb_markdown: `summary: |md\n  ### Key Points\n  - Bullet one\n  - Bullet two\n|`,

    // Network & Infra Icons
    wb_host: `host1: "Host\\n10.0.0.10" {\n  icon: net:host\n}`,
    wb_server: `srv1: "API Server" {\n  icon: net:server\n}`,
    wb_router: `rtr1: "Core Router" {\n  icon: net:router\n}`,
    wb_switch: `sw1: "Switch\\nVLAN 10" {\n  icon: net:switch\n}`,
    wb_firewall: `fw1: "Firewall" {\n  icon: net:firewall\n}`,
    wb_gateway: `gw1: "API Gateway" {\n  icon: net:gateway\n}`,
    wb_lb: `lb1: "Load Balancer" {\n  icon: net:loadbalancer\n}`,
    wb_cloud_net: `cdn: "Cloud / CDN" {\n  icon: net:cloud\n}`,
    wb_db_net: `db1: "PostgreSQL" {\n  shape: cylinder\n  icon: net:database\n}`,
    wb_k8s_pod: `pod1: "App Pod" {\n  icon: net:k8s_pod\n}`,

    // Containers, Links & Styling
    wb_container: `zone: "Zone Label" {\n  a: Service A\n  b: Service B\n  a -> b\n}`,
    wb_container_dashed: `tier: "Application Tier" {\n  style.stroke-dash: 4\n  api1: API 1 { icon: net:server }\n  api2: API 2 { icon: net:server }\n}`,
    wb_link: 'a -> b: "HTTPS"',
    wb_link_bi: 'a <-> b: "Sync"',
    wb_link_dashed: `a -> b: "Async" {\n  style.stroke-dash: 4\n}`,
    wb_link_highlight: `a -> b: "Alert Path" {\n  style.stroke: "#f59e0b"\n  style.stroke-width: 3\n}`,
    wb_style_highlight: `target.style.stroke: "#38bdf8"\ntarget.style.stroke-width: 3`,
    wb_classes: `classes: {\n  highlight: {\n    style.stroke: "#38bdf8"\n    style.stroke-width: 3\n  }\n  alert: {\n    style.stroke: "#ef4444"\n    style.stroke-width: 3\n  }\n}`,

    // D2 ERB / DSL Helpers
    dsl_loop: `<% (1..3).each do |i| %>\n  <%= server("app0#{i}", name: "App 0#{i}") %>\n<% end %>`,
    dsl_server: `<%= server("api", name: "API Server", subtitle: "Stateless") %>`,
    dsl_container: `<% container("app", label: "Application", dashed: true) do %>\n  <%= server("api1", name: "API 1") %>\n<% end %>`,
    dsl_chain: `<%= chain("client", "gw", "api") %>`,
    dsl_links: `<%= links("lb", "api1", "api2") %>`
  };

  const BOARD_STYLES = {
    slate: {
      bg: '#1e293b',
      border: '#334155',
      grid: 'lines',
      lineColor: 'rgba(148, 163, 184, 0.08)',
      d2Theme: 'slate',
      captionBg: 'rgba(15, 23, 42, 0.92)',
      captionFg: '#f8fafc',
      penBody: '#e2e8f0',
      penAccent: '#38bdf8',
      penTip: '#38bdf8',
      badgeBg: 'rgba(15, 23, 42, 0.65)',
      badgeFg: '#cbd5e1'
    },
    nord: {
      bg: '#2e3440',
      border: '#4c566a',
      grid: 'lines',
      lineColor: 'rgba(136, 192, 208, 0.08)',
      d2Theme: 'nord',
      captionBg: 'rgba(36, 41, 51, 0.92)',
      captionFg: '#eceff4',
      penBody: '#e5e9f0',
      penAccent: '#88c0d0',
      penTip: '#88c0d0',
      badgeBg: 'rgba(59, 66, 82, 0.78)',
      badgeFg: '#88c0d0'
    },
    dracula: {
      bg: '#282a36',
      border: '#6272a4',
      grid: 'lines',
      lineColor: 'rgba(189, 147, 249, 0.08)',
      d2Theme: 'dracula',
      captionBg: 'rgba(33, 34, 44, 0.92)',
      captionFg: '#f8f8f2',
      penBody: '#f8f8f2',
      penAccent: '#bd93f9',
      penTip: '#ff79c6',
      badgeBg: 'rgba(33, 34, 44, 0.78)',
      badgeFg: '#bd93f9'
    },
    amber: {
      bg: '#1c1917',
      border: '#78716c',
      grid: 'lines',
      lineColor: 'rgba(245, 158, 11, 0.08)',
      d2Theme: 'amber',
      captionBg: 'rgba(28, 25, 23, 0.92)',
      captionFg: '#fef3c7',
      penBody: '#f5f5f4',
      penAccent: '#f59e0b',
      penTip: '#fbbf24',
      badgeBg: 'rgba(41, 37, 36, 0.80)',
      badgeFg: '#fbbf24'
    },
    emerald: {
      bg: '#022c22',
      border: '#059669',
      grid: 'lines',
      lineColor: 'rgba(16, 185, 129, 0.09)',
      d2Theme: 'emerald',
      captionBg: 'rgba(2, 44, 34, 0.92)',
      captionFg: '#ecfdf5',
      penBody: '#ecfdf5',
      penAccent: '#10b981',
      penTip: '#34d399',
      badgeBg: 'rgba(6, 78, 59, 0.78)',
      badgeFg: '#6ee7b7'
    },
    chalkboard: {
      bg: '#152921',
      border: '#2c4a3e',
      grid: null,
      d2Theme: 'emerald',
      captionBg: 'rgba(10, 20, 16, 0.90)',
      captionFg: '#f1f5f9',
      penBody: '#f8fafc',
      penAccent: '#facc15',
      penTip: '#fef9c3',
      badgeBg: 'rgba(255, 255, 255, 0.09)',
      badgeFg: '#cbd5e1'
    },
    whiteboard: {
      bg: '#ffffff',
      border: '#e2e8f0',
      grid: null,
      d2Theme: 'light',
      captionBg: 'rgba(15, 23, 42, 0.88)',
      captionFg: '#f8fafc',
      penBody: '#1e293b',
      penAccent: '#0284c7',
      penTip: '#0f172a',
      badgeBg: 'rgba(15, 23, 42, 0.08)',
      badgeFg: '#475569'
    },
    dotgrid: {
      bg: '#fbfdff',
      border: '#cbd5e1',
      grid: 'dots',
      dotColor: '#cbd5e1',
      d2Theme: 'light',
      captionBg: 'rgba(15, 23, 42, 0.88)',
      captionFg: '#f8fafc',
      penBody: '#1e293b',
      penAccent: '#2563eb',
      penTip: '#0f172a',
      badgeBg: 'rgba(15, 23, 42, 0.08)',
      badgeFg: '#475569'
    },
    blueprint: {
      bg: '#0c2340',
      border: '#1d4ed8',
      grid: 'lines',
      lineColor: 'rgba(125, 211, 252, 0.13)',
      d2Theme: 'slate',
      captionBg: 'rgba(8, 22, 43, 0.92)',
      captionFg: '#e0f2fe',
      penBody: '#e0f2fe',
      penAccent: '#38bdf8',
      penTip: '#7dd3fc',
      badgeBg: 'rgba(14, 165, 233, 0.18)',
      badgeFg: '#7dd3fc'
    }
  };
  BOARD_STYLES.light = BOARD_STYLES.whiteboard;

  function getActiveWalkthroughSlug() {
    if (window.WalkthroughConfig && window.WalkthroughConfig.activeWalkthrough) {
      return window.WalkthroughConfig.activeWalkthrough;
    }
    const sel = document.getElementById('walkthrough-select');
    return sel ? sel.value : '';
  }

  function getActiveRecordingId() {
    const active = document.querySelector('.rec-item.active');
    return active ? (active.getAttribute('data-id') || '') : '';
  }

  // ---- SVG Geometry Extraction (uses browser SVG DOM once per compile) ----
  async function parseSvgScene(svgText) {
    const host = document.createElement('div');
    // Never use visibility:hidden here — visibility is inherited by children and would break visibility filtering!
    host.style.cssText = 'position:fixed;left:-99999px;top:0;width:1280px;height:720px;opacity:0;pointer-events:none;overflow:visible;';
    host.innerHTML = svgText;
    document.body.appendChild(host);

    try {
      const outerSvg = host.querySelector('svg');
      if (!outerSvg) return { vb: { x: 0, y: 0, w: 800, h: 500 }, primitives: [] };

      // D2 emits an outer <svg> wrapping an inner <svg class="d2-..." viewBox="...">
      const innerSvg = outerSvg.querySelector('svg[viewBox]') || outerSvg;
      const vbAttr = (innerSvg.getAttribute('viewBox') || outerSvg.getAttribute('viewBox') || '0 0 800 500').trim();
      const vbParts = vbAttr.split(/[\s,]+/).map(Number);
      const vb = {
        x: Number.isFinite(vbParts[0]) ? vbParts[0] : 0,
        y: Number.isFinite(vbParts[1]) ? vbParts[1] : 0,
        w: Number.isFinite(vbParts[2]) && vbParts[2] > 0 ? vbParts[2] : 800,
        h: Number.isFinite(vbParts[3]) && vbParts[3] > 0 ? vbParts[3] : 500
      };

      const rootScreenCtm = innerSvg.getScreenCTM();
      const invRoot = rootScreenCtm ? rootScreenCtm.inverse() : null;

      const primitives = [];
      const imageLoads = [];
      const skipTags = new Set(['defs', 'mask', 'clippath', 'pattern', 'symbol', 'marker', 'style', 'title', 'desc', 'metadata']);

      const isInsideSkipped = (el) => {
        let cur = el.parentElement;
        while (cur && cur !== host) {
          if (skipTags.has((cur.tagName || '').toLowerCase())) return true;
          cur = cur.parentElement;
        }
        return false;
      };

      const isTransparent = (val) => {
        if (!val || val === 'none' || val === 'transparent') return true;
        if (val.startsWith('url(')) return true;
        if (val.startsWith('rgba(') && /,\s*0(?:\.0+)?\s*\)$/.test(val)) return true;
        return false;
      };

      const toRootMatrix = (el) => {
        const ctm = el.getScreenCTM();
        if (ctm && invRoot) {
          try {
            return invRoot.multiply(ctm);
          } catch (_) {}
        }
        return new DOMMatrix();
      };

      const getGroupKey = (el) => {
        const parts = [];
        let cur = el.parentElement;
        while (cur && cur !== innerSvg && cur !== outerSvg && cur !== host) {
          const cls = (cur.getAttribute('class') || '').trim();
          const id = (cur.getAttribute('id') || '').trim();
          if (id) parts.push('#' + id);
          else if (cls) parts.push('.' + cls.split(/\s+/).slice(0, 2).join('.'));
          cur = cur.parentElement;
        }
        return parts.reverse().join('>');
      };

      const buildElementPath = (tag, el) => {
        if (tag === 'path') {
          const d = el.getAttribute('d');
          return d ? new Path2D(d) : null;
        }
        if (tag === 'rect') {
          const x = parseFloat(el.getAttribute('x') || '0');
          const y = parseFloat(el.getAttribute('y') || '0');
          const w = parseFloat(el.getAttribute('width') || '0');
          const h = parseFloat(el.getAttribute('height') || '0');
          if (!(w > 0 && h > 0)) return null;
          let rx = parseFloat(el.getAttribute('rx') || '0');
          let ry = parseFloat(el.getAttribute('ry') || rx || '0');
          rx = Math.min(rx, w / 2);
          ry = Math.min(ry, h / 2);
          const p = new Path2D();
          if (rx > 0 || ry > 0) {
            p.moveTo(x + rx, y);
            p.lineTo(x + w - rx, y);
            p.quadraticCurveTo(x + w, y, x + w, y + ry);
            p.lineTo(x + w, y + h - ry);
            p.quadraticCurveTo(x + w, y + h, x + w - rx, y + h);
            p.lineTo(x + rx, y + h);
            p.quadraticCurveTo(x, y + h, x, y + h - ry);
            p.lineTo(x, y + ry);
            p.quadraticCurveTo(x, y, x + rx, y);
            p.closePath();
          } else {
            p.rect(x, y, w, h);
          }
          return p;
        }
        if (tag === 'circle') {
          const cx = parseFloat(el.getAttribute('cx') || '0');
          const cy = parseFloat(el.getAttribute('cy') || '0');
          const r = parseFloat(el.getAttribute('r') || '0');
          if (!(r > 0)) return null;
          const p = new Path2D();
          p.arc(cx, cy, r, 0, Math.PI * 2);
          return p;
        }
        if (tag === 'ellipse') {
          const cx = parseFloat(el.getAttribute('cx') || '0');
          const cy = parseFloat(el.getAttribute('cy') || '0');
          const rx = parseFloat(el.getAttribute('rx') || '0');
          const ry = parseFloat(el.getAttribute('ry') || '0');
          if (!(rx > 0 && ry > 0)) return null;
          const p = new Path2D();
          p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          return p;
        }
        if (tag === 'line') {
          const x1 = parseFloat(el.getAttribute('x1') || '0');
          const y1 = parseFloat(el.getAttribute('y1') || '0');
          const x2 = parseFloat(el.getAttribute('x2') || '0');
          const y2 = parseFloat(el.getAttribute('y2') || '0');
          const p = new Path2D();
          p.moveTo(x1, y1);
          p.lineTo(x2, y2);
          return p;
        }
        if (tag === 'polygon' || tag === 'polyline') {
          const raw = (el.getAttribute('points') || '').trim();
          const nums = raw.split(/[\s,]+/).map(Number).filter(Number.isFinite);
          if (nums.length < 4) return null;
          const p = new Path2D();
          p.moveTo(nums[0], nums[1]);
          for (let i = 2; i < nums.length - 1; i += 2) {
            p.lineTo(nums[i], nums[i + 1]);
          }
          if (tag === 'polygon') p.closePath();
          return p;
        }
        return null;
      };

      const elements = innerSvg.querySelectorAll('path, rect, circle, ellipse, line, polygon, polyline, text, image');
      elements.forEach((el, domIdx) => {
        if (isInsideSkipped(el)) return;
        const tag = (el.tagName || '').toLowerCase();
        const cls = (el.getAttribute('class') || '');
        if (cls.includes('sketch-overlay')) return;

        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || el.getAttribute('visibility') === 'hidden') return;

        const opacity = parseFloat(cs.opacity);
        const effOpacity = Number.isFinite(opacity) ? opacity : 1;
        if (effOpacity <= 0.01) return;

        const matrix = toRootMatrix(el);
        const groupKey = getGroupKey(el);

        // Skip D2's full-canvas background rect so user's board style shows through
        if (tag === 'rect') {
          const rw = parseFloat(el.getAttribute('width') || '0');
          const rh = parseFloat(el.getAttribute('height') || '0');
          if (cls.includes('fill-N7') && rw >= vb.w * 0.92 && rh >= vb.h * 0.92) return;
          if (rw >= vb.w * 0.96 && rh >= vb.h * 0.96 && domIdx < 3) return;
        }

        if (tag === 'text') {
          const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt) return;
          const fill = cs.fill || '#0f172a';
          if (isTransparent(fill)) return;
          const x = parseFloat(el.getAttribute('x') || '0');
          const y = parseFloat(el.getAttribute('y') || '0');
          const fontSize = parseFloat(cs.fontSize) || 14;
          const isBold = cls.includes('text-bold') || parseInt(cs.fontWeight, 10) >= 600 || cs.fontWeight === 'bold';
          const fontWeight = isBold ? '700' : (cs.fontWeight || '500');
          const fontStyle = cs.fontStyle && cs.fontStyle !== 'normal' ? cs.fontStyle : '';
          const rawFamily = cs.fontFamily || '';
          const fontFamily = (rawFamily && !/d2-\d+-font/i.test(rawFamily))
            ? rawFamily
            : '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
          const textAnchor = cs.textAnchor || el.getAttribute('text-anchor') || 'start';
          let bbox = { x: x - 40, y: y - fontSize, width: txt.length * fontSize * 0.6, height: fontSize * 1.25 };
          try {
            const b = el.getBBox();
            if (b && b.width > 0) bbox = { x: b.x, y: b.y, width: b.width, height: b.height };
          } catch (_) {}

          const pStart = new DOMPoint(bbox.x, bbox.y + bbox.height * 0.65).matrixTransform(matrix);
          const pEnd = new DOMPoint(bbox.x + bbox.width, bbox.y + bbox.height * 0.65).matrixTransform(matrix);
          primitives.push({
            kind: 'text',
            sig: `text|${groupKey}|${txt}`,
            text: txt,
            x,
            y,
            bbox,
            matrix,
            fill,
            opacity: effOpacity,
            font: `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`.trim(),
            textAnchor,
            weight: Math.max(25, txt.length * 4),
            samplePts: [pStart, pEnd]
          });
          return;
        }

        if (tag === 'image') {
          const href = el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '';
          if (!href) return;
          const x = parseFloat(el.getAttribute('x') || '0');
          const y = parseFloat(el.getAttribute('y') || '0');
          const w = parseFloat(el.getAttribute('width') || '0');
          const h = parseFloat(el.getAttribute('height') || '0');
          if (!(w > 0 && h > 0)) return;
          const pCenter = new DOMPoint(x + w / 2, y + h / 2).matrixTransform(matrix);
          const item = {
            kind: 'image',
            sig: `img|${groupKey}|${Math.round(w)}x${Math.round(h)}|${href.slice(0, 48)}`,
            x,
            y,
            w,
            h,
            matrix,
            opacity: effOpacity,
            img: null,
            weight: 30,
            samplePts: [pCenter]
          };
          primitives.push(item);
          const img = new Image();
          img.crossOrigin = 'anonymous';
          const loadP = new Promise((resolve) => {
            img.onload = () => { item.img = img; resolve(); };
            img.onerror = () => resolve();
          });
          img.src = href;
          imageLoads.push(loadP);
          return;
        }

        // Vector shape / path
        const path2d = buildElementPath(tag, el);
        if (!path2d) return;

        const fill = isTransparent(cs.fill) ? null : cs.fill;
        const stroke = isTransparent(cs.stroke) ? null : cs.stroke;
        if (!fill && !stroke) return;

        const lineWidth = Math.max(0.75, parseFloat(cs.strokeWidth) || 1.5);
        const fillOpacity = Number.isFinite(parseFloat(cs.fillOpacity)) ? parseFloat(cs.fillOpacity) : 1;
        const strokeOpacity = Number.isFinite(parseFloat(cs.strokeOpacity)) ? parseFloat(cs.strokeOpacity) : 1;

        let dashArr = null;
        if (cs.strokeDasharray && cs.strokeDasharray !== 'none') {
          const parsed = cs.strokeDasharray.split(/[\s,]+/).map(Number).filter(n => Number.isFinite(n) && n >= 0);
          if (parsed.length > 0 && parsed.some(n => n > 0)) dashArr = parsed;
        }

        const rawD = tag === 'path' ? (el.getAttribute('d') || '') : '';
        const moveCount = tag === 'path' ? (rawD.match(/[Mm]/g) || []).length : 1;

        // Compute transformed bounding box in root SVG space (used for sketch fill+stroke pairing)
        let rootBBox = null;
        try {
          const b = el.getBBox();
          if (b && (b.width > 0 || b.height > 0)) {
            const c1 = new DOMPoint(b.x, b.y).matrixTransform(matrix);
            const c2 = new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(matrix);
            const minX = Math.min(c1.x, c2.x);
            const maxX = Math.max(c1.x, c2.x);
            const minY = Math.min(c1.y, c2.y);
            const maxY = Math.max(c1.y, c2.y);
            rootBBox = { x: minX, y: minY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
          }
        } catch (_) {}

        // In D2 --sketch mode, every node & arrowhead emits a clean 1-move contour immediately followed
        // by a multi-move RoughJS double-stroke path at the exact same location. Pair them so the pen
        // traces the clean single contour once while the sketchy double-stroke texture fades in smoothly.
        const prevPrim = primitives.length > 0 ? primitives[primitives.length - 1] : null;
        if (
          tag === 'path' &&
          moveCount >= 2 &&
          prevPrim &&
          prevPrim.kind === 'shape' &&
          prevPrim.tag === 'path' &&
          prevPrim.moveCount === 1 &&
          !prevPrim.sketchOverlay &&
          prevPrim.groupKey === groupKey &&
          prevPrim.rootBBox &&
          rootBBox
        ) {
          const pb = prevPrim.rootBBox;
          const pm = prevPrim.matrix;
          const sameMat = Math.abs(matrix.a - pm.a) < 1e-3 && Math.abs(matrix.b - pm.b) < 1e-3 &&
                          Math.abs(matrix.c - pm.c) < 1e-3 && Math.abs(matrix.d - pm.d) < 1e-3 &&
                          Math.abs(matrix.e - pm.e) < 0.5 && Math.abs(matrix.f - pm.f) < 0.5;
          const distC = Math.hypot(rootBBox.cx - pb.cx, rootBBox.cy - pb.cy);
          const tolW = Math.max(18, Math.max(pb.w, rootBBox.w) * 0.35);
          const tolH = Math.max(18, Math.max(pb.h, rootBBox.h) * 0.35);
          if (sameMat &&
              distC <= Math.max(18, Math.min(pb.w, pb.h) * 0.35 + 14) &&
              Math.abs(rootBBox.w - pb.w) <= tolW &&
              Math.abs(rootBBox.h - pb.h) <= tolH) {
            prevPrim.sketchOverlay = {
              path2d,
              matrix,
              fill,
              stroke,
              lineWidth,
              dashArr,
              opacity: effOpacity,
              fillOpacity,
              strokeOpacity
            };
            return;
          }
        }

        // For standalone RoughJS multi-pass paths (e.g. double-stroked connectors with 2+ M subpaths),
        // deduplicate overlapping passes so the pen draws smoothly once from start to end without teleporting.
        let primaryPath2d = path2d;
        let primaryLen = 0;
        let sketchOverlay = null;
        const samplePts = [];

        if (tag === 'path' && moveCount >= 2) {
          const subStrs = rawD.split(/(?=M)/).map(s => s.trim()).filter(s => s.startsWith('M'));
          if (subStrs.length >= 2) {
            const svgNS = 'http://www.w3.org/2000/svg';
            const tmpPath = document.createElementNS(svgNS, 'path');
            innerSvg.appendChild(tmpPath);
            try {
              const kept = [];
              const keptMeta = [];
              for (const sub of subStrs) {
                tmpPath.setAttribute('d', sub);
                const subLen = tmpPath.getTotalLength();
                if (!Number.isFinite(subLen) || subLen < 0.5) continue;
                const p0 = tmpPath.getPointAtLength(0);
                const pm = tmpPath.getPointAtLength(subLen * 0.5);
                const p1 = tmpPath.getPointAtLength(subLen);

                const isDup = keptMeta.some((km) => {
                  const tol = Math.max(14, Math.min(subLen, km.len) * 0.28);
                  const sameDir = Math.hypot(p0.x - km.p0.x, p0.y - km.p0.y) <= tol &&
                                  Math.hypot(p1.x - km.p1.x, p1.y - km.p1.y) <= tol;
                  const revDir  = Math.hypot(p0.x - km.p1.x, p0.y - km.p1.y) <= tol &&
                                  Math.hypot(p1.x - km.p0.x, p1.y - km.p0.y) <= tol;
                  const midNear = Math.hypot(pm.x - km.pm.x, pm.y - km.pm.y) <= tol;
                  return (sameDir || revDir) && midNear;
                });

                if (!isDup) {
                  kept.push(sub);
                  keptMeta.push({ len: subLen, p0, pm, p1 });
                }
              }

              if (kept.length > 0 && kept.length < subStrs.length) {
                const primaryD = kept.join(' ');
                primaryPath2d = new Path2D(primaryD);
                tmpPath.setAttribute('d', primaryD);
                primaryLen = tmpPath.getTotalLength();
                if (Number.isFinite(primaryLen) && primaryLen > 0) {
                  const samples = Math.min(80, Math.max(16, Math.ceil(primaryLen / 10)));
                  for (let s = 0; s <= samples; s++) {
                    const pt = tmpPath.getPointAtLength((primaryLen * s) / samples);
                    samplePts.push(new DOMPoint(pt.x, pt.y).matrixTransform(matrix));
                  }
                }
                sketchOverlay = {
                  path2d,
                  matrix,
                  fill: null,
                  stroke,
                  lineWidth,
                  dashArr,
                  opacity: effOpacity,
                  fillOpacity,
                  strokeOpacity,
                  skipAtFull: true
                };
              }
            } catch (_) {
            } finally {
              tmpPath.remove();
            }
          }
        }

        let totalLen = primaryLen;
        if (samplePts.length === 0) {
          try {
            if (typeof el.getTotalLength === 'function') {
              totalLen = el.getTotalLength();
              if (Number.isFinite(totalLen) && totalLen > 0) {
                const samples = Math.min(80, Math.max(16, Math.ceil(totalLen / 10)));
                for (let s = 0; s <= samples; s++) {
                  const pt = el.getPointAtLength((totalLen * s) / samples);
                  samplePts.push(new DOMPoint(pt.x, pt.y).matrixTransform(matrix));
                }
              }
            }
          } catch (_) {}
        }

        if (samplePts.length === 0) {
          try {
            const b = el.getBBox();
            totalLen = Math.max(10, (b.width + b.height) * 2);
            samplePts.push(
              new DOMPoint(b.x, b.y).matrixTransform(matrix),
              new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(matrix)
            );
          } catch (_) {
            totalLen = 60;
          }
        }

        const isTiny = !!(rootBBox && rootBBox.w < 24 && rootBBox.h < 24);
        const markerEndAttr = el.getAttribute('marker-end') || (cs.markerEnd && cs.markerEnd !== 'none' ? cs.markerEnd : '');
        const markerStartAttr = el.getAttribute('marker-start') || (cs.markerStart && cs.markerStart !== 'none' ? cs.markerStart : '');
        const arrowEnd = !!markerEndAttr && markerEndAttr !== 'none';
        const arrowStart = !!markerStartAttr && markerStartAttr !== 'none';

        const shapeAttrSig = tag === 'path'
          ? rawD.slice(0, 64)
          : `${Math.round(totalLen)}`;

        primitives.push({
          kind: 'shape',
          tag,
          groupKey,
          moveCount,
          rootBBox,
          isTiny,
          sig: `shape|${groupKey}|${tag}|${shapeAttrSig}`,
          path2d,
          primaryPath2d,
          sketchOverlay,
          matrix,
          fill,
          stroke,
          lineWidth,
          dashArr,
          arrowEnd,
          arrowStart,
          opacity: effOpacity,
          fillOpacity,
          strokeOpacity,
          totalLen: Math.max(1, totalLen),
          weight: isTiny ? 8 : Math.min(320, Math.max(18, totalLen * 0.45)),
          samplePts
        });
      });

      if (imageLoads.length > 0) {
        await Promise.all(imageLoads);
      }
      return { vb, primitives };
    } finally {
      host.remove();
    }
  }

  function markIncrementalPrimitives(compiledScenes) {
    let prevSigs = new Set();
    compiledScenes.forEach((scene, idx) => {
      if (idx === 0 || scene.startFrom === 'blank') {
        prevSigs = new Set();
      }
      const counts = new Map();
      const currentSigs = new Set();
      let newCount = 0;

      scene.primitives.forEach((prim) => {
        const c = (counts.get(prim.sig) || 0) + 1;
        counts.set(prim.sig, c);
        const uniqSig = `${prim.sig}#${c}`;
        currentSigs.add(uniqSig);
        prim.isNew = (idx === 0 || scene.startFrom === 'blank') ? true : !prevSigs.has(uniqSig);
        if (prim.isNew) newCount++;
      });

      // Fallback if D2 reflowed every path coordinate on a step: still animate freshly added items
      if (idx > 0 && newCount === 0 && scene.primitives.length > 0) {
        scene.primitives.forEach(p => { p.isNew = true; });
      }
      prevSigs = currentSigs;
    });
  }

  // ---- Canvas Drawing Primitives ----
  function drawBoardBackground(ctx, W, H, style) {
    ctx.save();
    ctx.fillStyle = style.bg;
    ctx.fillRect(0, 0, W, H);

    if (style.grid === 'dots') {
      ctx.fillStyle = style.dotColor || '#cbd5e1';
      const step = 28;
      for (let y = step; y < H; y += step) {
        for (let x = step; x < W; x += step) {
          ctx.fillRect(x, y, 1.5, 1.5);
        }
      }
    } else if (style.grid === 'lines') {
      ctx.strokeStyle = style.lineColor || 'rgba(51, 65, 85, 0.32)';
      ctx.lineWidth = 1;
      const step = 36;
      ctx.beginPath();
      for (let x = step; x < W; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
      }
      for (let y = step; y < H; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();
    }

    // Subtle frame border
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
    ctx.restore();
  }

  function computeViewportTransform(vb, W, H, hasCaptions) {
    const padX = 48;
    const padTop = 44;
    const padBottom = hasCaptions ? 92 : 44;
    const availW = Math.max(100, W - padX * 2);
    const availH = Math.max(100, H - padTop - padBottom);
    const scale = Math.min(availW / vb.w, availH / vb.h);
    const offsetX = padX + (availW - vb.w * scale) / 2 - vb.x * scale;
    const offsetY = padTop + (availH - vb.h * scale) / 2 - vb.y * scale;
    return { scale, offsetX, offsetY };
  }

  function samplePointAt(pts, t) {
    if (!pts || pts.length === 0) return null;
    if (pts.length === 1) return pts[0];
    const clamped = Math.max(0, Math.min(1, t));
    const idxF = clamped * (pts.length - 1);
    const i0 = Math.floor(idxF);
    const i1 = Math.min(pts.length - 1, i0 + 1);
    const frac = idxF - i0;
    return {
      x: pts[i0].x + (pts[i1].x - pts[i0].x) * frac,
      y: pts[i0].y + (pts[i1].y - pts[i0].y) * frac
    };
  }

  function drawPrimitive(ctx, prim, progress, vp) {
    if (progress <= 0) return null;
    const m = prim.matrix;
    ctx.save();
    ctx.translate(vp.offsetX, vp.offsetY);
    ctx.scale(vp.scale, vp.scale);
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);

    let tipSvgPt = null;

    if (prim.kind === 'shape') {
      const ov = prim.sketchOverlay;
      if (progress >= 1) {
        if (prim.fill) {
          ctx.globalAlpha = prim.opacity * prim.fillOpacity;
          ctx.fillStyle = prim.fill;
          ctx.fill(prim.path2d);
        }
        if (prim.stroke) {
          ctx.globalAlpha = prim.opacity * prim.strokeOpacity;
          ctx.strokeStyle = prim.stroke;
          ctx.lineWidth = prim.lineWidth;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (prim.dashArr) ctx.setLineDash(prim.dashArr);
          ctx.stroke(prim.path2d);
        }
        if (ov && !ov.skipAtFull) {
          if (!prim.fill && ov.fill) {
            ctx.globalAlpha = ov.opacity * ov.fillOpacity;
            ctx.fillStyle = ov.fill;
            ctx.fill(ov.path2d);
          }
          if (ov.stroke) {
            ctx.globalAlpha = ov.opacity * ov.strokeOpacity;
            ctx.strokeStyle = ov.stroke;
            ctx.lineWidth = ov.lineWidth;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.setLineDash(ov.dashArr || []);
            ctx.stroke(ov.path2d);
          }
        }
      } else {
        const strokeP = Math.min(1, progress / 0.84);
        const fillP = progress > 0.72 ? Math.min(1, (progress - 0.72) / 0.28) : 0;

        if (prim.fill && fillP > 0) {
          ctx.globalAlpha = prim.opacity * prim.fillOpacity * fillP;
          ctx.fillStyle = prim.fill;
          ctx.fill(prim.path2d);
        }
        const drawStrokeColor = prim.stroke || (ov && ov.stroke) || prim.fill;
        if (drawStrokeColor) {
          ctx.globalAlpha = prim.opacity * (prim.stroke ? prim.strokeOpacity : 0.85);
          ctx.strokeStyle = drawStrokeColor;
          ctx.lineWidth = prim.stroke ? prim.lineWidth : ((ov && ov.lineWidth) || 1.5);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const drawn = Math.max(0.5, prim.totalLen * strokeP);
          ctx.setLineDash([drawn, prim.totalLen + 10]);
          ctx.stroke(prim.primaryPath2d || prim.path2d);
        }
        if (ov && fillP > 0 && ov.stroke) {
          ctx.globalAlpha = ov.opacity * ov.strokeOpacity * fillP;
          ctx.strokeStyle = ov.stroke;
          ctx.lineWidth = ov.lineWidth;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.setLineDash(ov.dashArr || []);
          ctx.stroke(ov.path2d);
        }
        tipSvgPt = prim.isTiny && prim.rootBBox
          ? { x: prim.rootBBox.cx, y: prim.rootBBox.cy }
          : samplePointAt(prim.samplePts, strokeP);
      }
    } else if (prim.kind === 'text') {
      ctx.font = prim.font;
      ctx.fillStyle = prim.fill;
      ctx.textAlign = prim.textAnchor === 'middle' ? 'center' : (prim.textAnchor === 'end' ? 'right' : 'left');
      ctx.textBaseline = 'alphabetic';

      if (progress >= 1) {
        ctx.globalAlpha = prim.opacity;
        ctx.fillText(prim.text, prim.x, prim.y);
      } else {
        ctx.globalAlpha = prim.opacity;
        ctx.beginPath();
        ctx.rect(
          prim.bbox.x - 6,
          prim.bbox.y - 6,
          (prim.bbox.width + 12) * progress,
          prim.bbox.height + 14
        );
        ctx.clip();
        ctx.fillText(prim.text, prim.x, prim.y);
        tipSvgPt = samplePointAt(prim.samplePts, progress);
      }
    } else if (prim.kind === 'image' && prim.img) {
      const alpha = prim.opacity * Math.min(1, progress);
      ctx.globalAlpha = alpha;
      const scalePop = progress < 1 ? (0.85 + 0.15 * progress) : 1;
      const cx = prim.x + prim.w / 2;
      const cy = prim.y + prim.h / 2;
      ctx.translate(cx, cy);
      ctx.scale(scalePop, scalePop);
      ctx.drawImage(prim.img, -prim.w / 2, -prim.h / 2, prim.w, prim.h);
      if (progress < 1) {
        tipSvgPt = samplePointAt(prim.samplePts, progress);
      }
    }

    ctx.restore();

    // Draw SVG marker arrowheads in root viewport coordinates
    if (prim.kind === 'shape' && prim.samplePts && prim.samplePts.length >= 2) {
      const drawArrow = (pFrom, pTo, color) => {
        const dx = pTo.x - pFrom.x;
        const dy = pTo.y - pFrom.y;
        const ang = Math.atan2(dy, dx);
        const headLen = Math.min(20, Math.max(9, (prim.lineWidth || 2) * 4.5 * Math.min(1.6, vp.scale)));
        const tx = vp.offsetX + pTo.x * vp.scale;
        const ty = vp.offsetY + pTo.y * vp.scale;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(ang);
        ctx.globalAlpha = prim.opacity * prim.strokeOpacity;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(-headLen, -headLen * 0.52);
        ctx.lineTo(-headLen * 0.78, 0);
        ctx.lineTo(-headLen, headLen * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      const arrowColor = prim.stroke || prim.fill || '#94a3b8';
      if (prim.arrowStart && progress > 0.08) {
        drawArrow(prim.samplePts[1], prim.samplePts[0], arrowColor);
      }
      if (prim.arrowEnd && progress >= 0.92) {
        const pts = prim.samplePts;
        drawArrow(pts[pts.length - 2], pts[pts.length - 1], arrowColor);
      }
    }

    if (!tipSvgPt) return null;
    return {
      x: vp.offsetX + tipSvgPt.x * vp.scale,
      y: vp.offsetY + tipSvgPt.y * vp.scale,
      color: prim.stroke || prim.fill || null
    };
  }

  function drawMarkerPen(ctx, tip, style) {
    if (!tip) return;
    const lift = Math.max(0, tip.lift || 0);
    ctx.save();
    ctx.translate(tip.x, tip.y);

    // Subtle soft shadow on board surface (widens slightly when pen lifts between shapes)
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0.07, 0.16 - lift * 0.006).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(16 + lift * 0.6, 12 + lift * 0.4, 18 + lift * 0.5, 5 + lift * 0.2, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Apply subtle lift offset when gliding between shapes
    if (lift > 0.1) {
      ctx.translate(lift * 0.45, -lift);
    }

    // Rotate marker angled at ~42 degrees like a right-hand whiteboard pen
    ctx.rotate(-0.78);

    // Marker nib
    ctx.fillStyle = tip.color || style.penTip;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(12, -4.5);
    ctx.lineTo(12, 4.5);
    ctx.closePath();
    ctx.fill();

    // Tapered collar
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(12, -5.5);
    ctx.lineTo(24, -7.5);
    ctx.lineTo(24, 7.5);
    ctx.lineTo(12, 5.5);
    ctx.closePath();
    ctx.fill();

    // Accent ring
    ctx.fillStyle = style.penAccent;
    ctx.fillRect(24, -7.5, 9, 15);

    // Marker barrel
    ctx.fillStyle = style.penBody;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(33, -7.5, 76, 15, [0, 6, 6, 0]) : ctx.rect(33, -7.5, 76, 15);
    ctx.fill();

    // Specular highlight along barrel
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(36, -5, 68, 3.5);

    ctx.restore();
  }

  const WB_TTS_ABBREV_RE = /\b(?:e\.g|i\.e|vs|etc|dr|mr|mrs|ms|prof|sr|jr|st|no|fig|approx|min|max)\.$/i;
  const WB_TTS_MAX_CHUNK_CHARS = 360;
  const wbTtsTimingsMap = new Map();

  function splitWbLineIntoSentences(line) {
    const rawParts = String(line || '').split(/(?<=[.!?…])\s+/).map(s => s.trim()).filter(Boolean);
    if (rawParts.length <= 1) return rawParts;
    const merged = [];
    rawParts.forEach((part) => {
      if (merged.length > 0 && WB_TTS_ABBREV_RE.test(merged[merged.length - 1])) {
        merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
      } else {
        merged.push(part);
      }
    });
    const finalParts = [];
    merged.forEach((s) => {
      if (s.length <= WB_TTS_MAX_CHUNK_CHARS) {
        finalParts.push(s);
      } else {
        const clauses = s.split(/(?<=[,;:])\s+/).map(c => c.trim()).filter(Boolean);
        let buf = '';
        clauses.forEach((c) => {
          if (buf && buf.length + 1 + c.length > WB_TTS_MAX_CHUNK_CHARS) {
            finalParts.push(buf);
            buf = c;
          } else {
            buf = buf ? `${buf} ${c}` : c;
          }
        });
        if (buf) finalParts.push(buf);
      }
    });
    return finalParts;
  }

  function estimateWordSyllables(word) {
    const raw = String(word || '').replace(/^[`'"(\[{]+|[`'".,!?;:\])}]$/g, '');
    if (!raw) return 1;
    if (/^\d+(?:\.\d+){1,3}(?:\/\d+)?$/.test(raw)) {
      const digits = (raw.match(/\d/g) || []).length;
      const dots = (raw.match(/[./]/g) || []).length;
      return Math.max(2.5, digits * 1.65 + dots * 1.2);
    }
    if (/[\/_\-:]/.test(raw) && raw.length > 4) {
      const parts = raw.split(/[\/_\-:]+/).filter(Boolean);
      if (parts.length > 1) {
        return parts.reduce((sum, p) => sum + estimateWordSyllables(p), 0) + (parts.length - 1) * 0.9;
      }
    }
    const clean = raw.replace(/[^a-zA-Z0-9]/g, '');
    if (!clean) return 1;
    if (/^\d+$/.test(clean)) return Math.max(1.5, clean.length * 1.8);
    if (/^[A-Z0-9]{2,6}$/.test(clean)) return Math.max(2.0, clean.length * 1.45);
    const lower = clean.toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const groups = lower.match(/[aeiouy]{1,2}/g);
    if (!groups || groups.length === 0) return Math.max(2.0, clean.length * 0.85);
    return Math.max(1, groups.length);
  }

  function buildCaptionWordTimings(captionText, serverTimings = null, totalDurSec = 0) {
    const raw = String(captionText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!raw) return [];

    const chunks = [];
    const tokens = [];
    const paras = raw.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
    let idx = 0;

    paras.forEach((para, pIdx) => {
      const lines = para.split('\n').map(l => l.trim()).filter(Boolean);
      lines.forEach((line, lIdx) => {
        const sents = splitWbLineIntoSentences(line);
        sents.forEach((sent, sIdx) => {
          const words = sent.split(/\s+/).filter(Boolean);
          if (words.length === 0) return;
          const isLastSentInLine = (sIdx === sents.length - 1);
          const isLastLineInPara = (lIdx === lines.length - 1);
          const isLastPara = (pIdx === paras.length - 1);
          const isLastOverall = isLastSentInLine && isLastLineInPara && isLastPara;

          const chunkTokens = [];
          words.forEach((w, wIdx) => {
            const isLastWordInSent = (wIdx === words.length - 1);
            let weight = Math.max(1.2, estimateWordSyllables(w) + Math.min(2.5, w.length * 0.12));
            if (/[,;:]$/.test(w)) weight += 1.5;
            else if (/[.!?…]$/.test(w)) weight += 2.2;
            if (/[\)\]\}]/.test(w)) weight += 0.9;

            const tok = {
              idx: idx++,
              text: w,
              weight,
              breakAfter: isLastWordInSent && isLastSentInLine && !(isLastLineInPara && isLastPara)
            };
            chunkTokens.push(tok);
            tokens.push(tok);
          });

          const trailingPauseWeight = isLastOverall ? 0 : (isLastSentInLine ? (isLastLineInPara ? 4.8 : 2.8) : 1.8);
          chunks.push({ tokens: chunkTokens, trailingPauseWeight });
        });
      });
    });

    if (tokens.length === 0) return [];

    if (Array.isArray(serverTimings) && serverTimings.length === chunks.length) {
      const lastEntry = serverTimings[serverTimings.length - 1];
      const maxTime = Math.max(
        0.25,
        totalDurSec || 0,
        (Array.isArray(lastEntry) ? Number(lastEntry[2] || lastEntry[1]) : 0) || 0
      );
      chunks.forEach((ch, cIdx) => {
        const entry = serverTimings[cIdx];
        const s = Math.max(0, Number(entry[0]) || 0);
        const e = Math.max(s + 0.05, Number(entry[1]) || s + 0.05);
        const pe = Math.max(e, Number(entry[2]) || e);
        const speechSpan = e - s;
        const chunkWeight = ch.tokens.reduce((sum, t) => sum + t.weight, 0) || 1;
        let acc = 0;
        ch.tokens.forEach((t, tIdx) => {
          const tStart = s + (acc / chunkWeight) * speechSpan;
          acc += t.weight;
          const tEnd = (tIdx === ch.tokens.length - 1) ? pe : (s + (acc / chunkWeight) * speechSpan);
          t.startSec = tStart;
          t.endSec = tEnd;
          t.startFrac = Math.min(1, tStart / maxTime);
          t.endFrac = Math.min(1, tEnd / maxTime);
        });
      });
      return tokens;
    }

    let totalWeight = 0;
    chunks.forEach((ch) => {
      ch.tokens.forEach((t) => { totalWeight += t.weight; });
      totalWeight += ch.trailingPauseWeight;
    });
    if (totalWeight <= 0) totalWeight = 1;

    const effDur = totalDurSec > 0 ? totalDurSec : 1;
    let acc = 0;
    chunks.forEach((ch) => {
      ch.tokens.forEach((t, tIdx) => {
        const startF = acc / totalWeight;
        acc += t.weight;
        if (tIdx === ch.tokens.length - 1) acc += ch.trailingPauseWeight;
        const endF = acc / totalWeight;
        t.startFrac = startF;
        t.endFrac = endF;
        t.startSec = startF * effDur;
        t.endSec = endF * effDur;
      });
    });
    return tokens;
  }

  function drawOverlayHud(ctx, W, H, stepIdx, totalSteps, captionText, showCaptions, style, showSceneBadge = true, speechFrac = null, speechMeta = null) {
    // Top-right subtle scene indicator (optional)
    if (showSceneBadge && totalSteps > 1) {
      const label = `Scene ${stepIdx + 1} / ${totalSteps}`;
      ctx.save();
      ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const tw = ctx.measureText(label).width;
      const bw = tw + 20;
      const bx = W - bw - 18;
      const by = 14;
      ctx.fillStyle = style.badgeBg;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, bw, 26, 13) : ctx.rect(bx, by, bw, 26);
      ctx.fill();
      ctx.fillStyle = style.badgeFg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw / 2, by + 13.5);
      ctx.restore();
    }

    if (!showCaptions || !captionText) return;
    const serverTimings = (speechMeta && Array.isArray(speechMeta.timings)) ? speechMeta.timings : null;
    const speechDur = (speechMeta && speechMeta.speechDur > 0) ? speechMeta.speechDur : 0;
    const tokens = buildCaptionWordTimings(captionText, serverTimings, speechDur);
    if (tokens.length === 0) return;

    ctx.save();
    const baseFont = '500 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.font = baseFont;
    const maxTextW = Math.min(W - 140, 880);
    const spaceW = ctx.measureText(' ').width;

    // Wrap token objects into lines preserving explicit newlines
    const wrappedLines = [];
    let curLine = [];
    let curW = 0;
    tokens.forEach((tok) => {
      const wW = ctx.measureText(tok.text).width;
      const needed = curLine.length > 0 ? (curW + spaceW + wW) : wW;
      if (curLine.length > 0 && needed > maxTextW) {
        wrappedLines.push({ tokens: curLine, width: curW });
        curLine = [tok];
        curW = wW;
      } else {
        curLine.push(tok);
        curW = needed;
      }
      if (tok.breakAfter) {
        wrappedLines.push({ tokens: curLine, width: curW });
        curLine = [];
        curW = 0;
      }
    });
    if (curLine.length > 0) {
      wrappedLines.push({ tokens: curLine, width: curW });
    }

    // Determine currently spoken word & active 2-line rolling page
    const speechSec = (speechMeta && typeof speechMeta.speechSec === 'number' && isFinite(speechMeta.speechSec)) ? speechMeta.speechSec : null;
    const isTrackingSpeech = (speechSec !== null) || (typeof speechFrac === 'number' && isFinite(speechFrac));
    let activeWordIdx = -1;
    if (speechSec !== null && speechDur > 0 && typeof tokens[0].startSec === 'number') {
      if (speechSec >= speechDur - 0.01) {
        activeWordIdx = tokens.length;
      } else {
        const hit = tokens.find(t => speechSec >= t.startSec && speechSec < t.endSec);
        if (hit) {
          activeWordIdx = hit.idx;
        } else {
          let lastBefore = 0;
          for (let i = 0; i < tokens.length; i++) {
            if (tokens[i].startSec <= speechSec) lastBefore = i;
            else break;
          }
          activeWordIdx = lastBefore;
        }
      }
    } else if (typeof speechFrac === 'number' && isFinite(speechFrac)) {
      if (speechFrac >= 0.998) {
        activeWordIdx = tokens.length; // Finished speaking: show final page cleanly
      } else {
        const clamped = Math.max(0, Math.min(0.9999, speechFrac));
        const hit = tokens.find(t => clamped >= t.startFrac && clamped < t.endFrac);
        activeWordIdx = hit ? hit.idx : (tokens.length - 1);
      }
    }

    let visibleLines = wrappedLines;
    let pageIdx = 0;
    let totalPages = 1;
    const maxLinesPerPage = 1;

    if (wrappedLines.length > maxLinesPerPage) {
      totalPages = Math.ceil(wrappedLines.length / maxLinesPerPage);
      if (isTrackingSpeech) {
        const lookupIdx = Math.min(tokens.length - 1, Math.max(0, activeWordIdx));
        let activeLineIdx = wrappedLines.findIndex(ln => ln.tokens.some(t => t.idx === lookupIdx));
        if (activeLineIdx < 0) activeLineIdx = wrappedLines.length - 1;
        pageIdx = Math.floor(activeLineIdx / maxLinesPerPage);
        const startLine = pageIdx * maxLinesPerPage;
        visibleLines = wrappedLines.slice(startLine, startLine + maxLinesPerPage);
      } else {
        visibleLines = wrappedLines.slice(0, maxLinesPerPage);
      }
    }

    const lineH = 28;
    const maxW = Math.max(...visibleLines.map(ln => ln.width), 80);
    const padX = 24;
    const padY = 9;
    const pageBadgeExtra = totalPages > 1 ? 46 : 0;
    const boxW = Math.min(W - 56, maxW + padX * 2 + pageBadgeExtra);
    const boxH = lineH + padY * 2;
    const boxX = (W - boxW) / 2;
    const boxY = H - boxH - 16;

    ctx.fillStyle = style.captionBg;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(boxX, boxY, boxW, boxH, 10) : ctx.rect(boxX, boxY, boxW, boxH);
    ctx.fill();

    // Subtle border for readability
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Optional compact page badge when caption spans multiple single-line pages
    if (totalPages > 1) {
      ctx.save();
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${pageIdx + 1}/${totalPages}`, boxX + boxW - 14, boxY + boxH / 2);
      ctx.restore();
    }

    const textCenterX = boxX + (boxW - (totalPages > 1 ? 26 : 0)) / 2;
    ctx.font = baseFont;
    ctx.fillStyle = style.captionFg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (visibleLines.length > 0) {
      const lineStr = visibleLines[0].tokens.map(t => t.text).join(' ');
      ctx.fillText(lineStr, textCenterX, boxY + boxH / 2);
    }

    ctx.restore();
  }

  function renderSceneFrame(ctx, W, H, scene, stepIdx, totalSteps, drawFrac, opts, penState = null, speechFrac = null, speechMeta = null) {
    const style = BOARD_STYLES[opts.boardStyle] || BOARD_STYLES.whiteboard;
    drawBoardBackground(ctx, W, H, style);
    if (!scene || !scene.primitives) return;

    const showCaptions = opts.showCaptions && !!(scene.narration && scene.narration.trim());
    const vp = computeViewportTransform(scene.vb, W, H, showCaptions);

    const newPrims = scene.primitives.filter(p => p.isNew);
    const totalWeight = newPrims.reduce((acc, p) => acc + (p.weight || 20), 0) || 1;
    const clampedDraw = Math.max(0, Math.min(1, drawFrac));

    let activeTip = null;
    let accum = 0;

    scene.primitives.forEach((prim) => {
      if (!prim.isNew) {
        drawPrimitive(ctx, prim, 1, vp);
        return;
      }
      if (clampedDraw >= 1) {
        drawPrimitive(ctx, prim, 1, vp);
        return;
      }
      const w = prim.weight || 20;
      const startF = accum / totalWeight;
      const endF = (accum + w) / totalWeight;
      accum += w;

      if (clampedDraw <= startF) return;
      if (clampedDraw >= endF) {
        drawPrimitive(ctx, prim, 1, vp);
      } else {
        const localP = (clampedDraw - startF) / Math.max(0.0001, endF - startF);
        const tip = drawPrimitive(ctx, prim, localP, vp);
        if (tip) activeTip = tip;
      }
    });

    if (opts.showPen && activeTip && clampedDraw < 1) {
      let drawTip = activeTip;
      if (penState) {
        if (!penState.ready) {
          penState.x = activeTip.x;
          penState.y = activeTip.y;
          penState.lift = 0;
          penState.ready = true;
        } else {
          const dx = activeTip.x - penState.x;
          const dy = activeTip.y - penState.y;
          const dist = Math.hypot(dx, dy);
          const alpha = dist > 55 ? 0.24 : 0.42;
          penState.x += dx * alpha;
          penState.y += dy * alpha;
          const targetLift = dist > 26 ? Math.min(12, (dist - 26) * 0.14) : 0;
          penState.lift += (targetLift - penState.lift) * 0.3;
        }
        drawTip = { x: penState.x, y: penState.y, color: activeTip.color, lift: penState.lift };
      }
      drawMarkerPen(ctx, drawTip, style);
    }
    const showSceneBadge = opts.showSceneBadge !== false;
    drawOverlayHud(ctx, W, H, stepIdx, totalSteps, scene.narration, showCaptions, style, showSceneBadge, speechFrac, speechMeta);
  }

  // ---- Main Studio Controller ----
  const initWhiteboardStudio = () => {
    const modal = document.getElementById('whiteboard-animator-modal');
    if (!modal || modal._wbStudioInitialized) return;
    modal._wbStudioInitialized = true;

    const triggerBtn = document.getElementById('record-whiteboard-btn');
    const closeBtn = document.getElementById('wb-close-btn');
    const titleInput = document.getElementById('wb-title-input');
    const templatesBtn = document.getElementById('wb-templates-btn');
    const compileBtn = document.getElementById('wb-compile-btn');
    const saveBtn = document.getElementById('wb-save-btn');
    const recordSaveBtn = document.getElementById('wb-record-save-btn');
    const recordSaveLabel = document.getElementById('wb-record-save-label');

    // Snippets & Icons toolbar elements
    const snippetsWrapper = document.getElementById('wb-snippets-wrapper');
    const snippetsBtn = document.getElementById('wb-snippets-btn');
    const snippetsMenu = document.getElementById('wb-snippets-menu');
    const snippetsSearch = document.getElementById('wb-snippets-search');
    const snippetsList = document.getElementById('wb-snippets-list');
    const iconsWrapper = document.getElementById('wb-icons-wrapper');
    const iconsBtn = document.getElementById('wb-icons-btn');
    const iconsMenu = document.getElementById('wb-icons-menu');
    const iconsSearch = document.getElementById('wb-icons-search');
    const iconsCats = document.getElementById('wb-icons-cats');
    const iconsGrid = document.getElementById('wb-icons-grid');
    const iconsFooterPreview = document.getElementById('wb-icons-footer-preview');

    // New Whiteboard / Template Picker Modal elements
    const wbNewModal = document.getElementById('wb-new-modal');
    const wbNewModalTitle = document.getElementById('wb-new-modal-title');
    const wbNewModalClose = document.getElementById('wb-new-modal-close');
    const wbNewModalCancel = document.getElementById('wb-new-modal-cancel');
    const wbNewModalCreate = document.getElementById('wb-new-modal-create');
    const wbNewModalCreateLabel = document.getElementById('wb-new-modal-create-label');
    const wbNewTitleInput = document.getElementById('wb-new-title-input');
    const wbNewTemplateSelect = document.getElementById('wb-new-template-select');
    const wbNewTemplateDesc = document.getElementById('wb-new-template-desc');
    const wbNewThemeSelect = document.getElementById('wb-new-theme-select');
    const wbNewLayoutSelect = document.getElementById('wb-new-layout-select');
    const wbNewSketchToggle = document.getElementById('wb-new-sketch-toggle');
    const wbNewError = document.getElementById('wb-new-error');
    const wbNewDraftRow = document.getElementById('wb-new-draft-row');
    const wbNewResumeDraftBtn = document.getElementById('wb-new-resume-draft-btn');
    const wbNewPreviewContainer = document.getElementById('wb-new-preview-container');
    const wbNewPreviewLoading = document.getElementById('wb-new-preview-loading');
    const wbNewPreviewSvg = document.getElementById('wb-new-preview-svg');
    const wbNewPreviewStatus = document.getElementById('wb-new-preview-status');
    const wbNewPreviewScenes = document.getElementById('wb-new-preview-scenes');
    const wbNewPreviewNarration = document.getElementById('wb-new-preview-narration');

    const tabScript = document.getElementById('wb-tab-script');
    const tabScenes = document.getElementById('wb-tab-scenes');
    const panelScript = document.getElementById('wb-panel-script');
    const panelScenes = document.getElementById('wb-panel-scenes');
    const scenesBadge = document.getElementById('wb-scenes-badge');
    const scenesList = document.getElementById('wb-scenes-list');
    const addSceneBtn = document.getElementById('wb-add-scene-btn');
    const addSceneCaret = document.getElementById('wb-add-scene-caret');
    const addSceneMenu = document.getElementById('wb-add-scene-menu');
    const addSceneWrapper = document.getElementById('wb-add-scene-wrapper');
    const wrapToggle = document.getElementById('wb-wrap-toggle');
    const vimToggle = document.getElementById('wb-vim-toggle');
    const fontFamilySel = document.getElementById('wb-font-family');
    const fontDecBtn = document.getElementById('wb-font-dec');
    const fontIncBtn = document.getElementById('wb-font-inc');
    const fontSizeLabel = document.getElementById('wb-font-size-label');
    const vimModeEl = document.getElementById('wb-vim-mode');
    const d2Textarea = document.getElementById('wb-d2-textarea');

    const boardStyleSel = document.getElementById('wb-board-style');
    const voiceSel = document.getElementById('wb-voice-select');
    const rateSel = document.getElementById('wb-rate-select');
    const layoutSel = document.getElementById('wb-layout-select');
    const sketchToggle = document.getElementById('wb-sketch-toggle');
    const penToggle = document.getElementById('wb-pen-toggle');
    const captionsToggle = document.getElementById('wb-captions-toggle');
    const sceneBadgeToggle = document.getElementById('wb-scene-badge-toggle');
    const settingsBtn = document.getElementById('wb-settings-btn');
    const settingsMenu = document.getElementById('wb-settings-menu');
    const settingsWrapper = document.getElementById('wb-settings-wrapper');

    const canvas = document.getElementById('wb-stage-canvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    const errorBanner = document.getElementById('wb-error-banner');
    const playBtn = document.getElementById('wb-play-btn');
    const stopBtn = document.getElementById('wb-stop-btn');
    const scenePills = document.getElementById('wb-scene-pills');
    const statusText = document.getElementById('wb-status-text');
    const downloadWebmBtn = document.getElementById('wb-download-webm-btn');

    let cm = null;
    let compiledScenes = [];
    let activeSceneIdx = -1;
    let isDirty = false;
    let isSavingScript = false;
    let autoCompileTimer = null;
    let compileFlashTimer = null;
    let saveFlashTimer = null;
    let isPlaying = false;
    let isRecording = false;
    let stopFlag = false;
    let activeAudioCtx = null;
    let activeRecorder = null;
    let activeRafId = null;
    let lastWebmUrl = null;
    let editingVideoId = null;
    let editingIsLive = false;
    let createdLiveStepId = null;
    const COMPILE_BTN_DEFAULT_HTML = '<i class="fas fa-sync-alt"></i> Compile';
    const SAVE_BTN_LIVE_HTML = '<i class="fas fa-save"></i> Save Changes';
    const SAVE_BTN_SCRIPT_HTML = '<i class="fas fa-save"></i> Save Changes';
    const currentSaveBtnHtml = () => (editingVideoId && !editingIsLive ? SAVE_BTN_SCRIPT_HTML : SAVE_BTN_LIVE_HTML);

    const stageCtxMenu = document.getElementById('wb-stage-context-menu');
    const stageCtxPlay = document.getElementById('wb-ctx-play');
    const stageCtxPlayLabel = document.getElementById('wb-ctx-play-label');
    const stageCtxCompile = document.getElementById('wb-ctx-compile');
    const stageCtxExportDownload = document.getElementById('wb-ctx-export-download');
    const stageCtxExportNotebook = document.getElementById('wb-ctx-export-notebook');
    const stageCtxExportSource = document.getElementById('wb-ctx-export-source');
    const hideStageCtxMenu = () => { if (stageCtxMenu) stageCtxMenu.style.display = 'none'; };

    const draftStorageKey = () => `ctlabs_wb_draft_${getActiveWalkthroughSlug() || 'default'}`;

    const readDraft = () => {
      try {
        const raw = localStorage.getItem(draftStorageKey());
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object' && typeof parsed.source === 'string' && parsed.source.trim()) ? parsed : null;
      } catch (_) {
        return null;
      }
    };

    const writeDraft = (title, source, config) => {
      try {
        localStorage.setItem(draftStorageKey(), JSON.stringify({
          title: title || '',
          source: source || '',
          config: config || {},
          updatedAt: Date.now()
        }));
        return true;
      } catch (_) {
        return false;
      }
    };

    const clearDraft = () => {
      try { localStorage.removeItem(draftStorageKey()); } catch (_) {}
    };

    const closeModal = () => {
      stopPlayback();
      hideStageCtxMenu();
      if (settingsMenu) settingsMenu.style.display = 'none';
      if (addSceneMenu) addSceneMenu.style.display = 'none';
      if (snippetsMenu) snippetsMenu.style.display = 'none';
      if (iconsMenu) iconsMenu.style.display = 'none';
      if (wbNewModal) wbNewModal.style.display = 'none';
      modal.style.display = 'none';
      if (createdLiveStepId) {
        const targetId = createdLiveStepId;
        createdLiveStepId = null;
        window.location.href = `/demo?walkthrough=${encodeURIComponent(getActiveWalkthroughSlug())}&recording=${encodeURIComponent(targetId)}`;
      }
    };

    const scheduleAutoCompile = () => {
      isDirty = true;
      if (autoCompileTimer) clearTimeout(autoCompileTimer);
      autoCompileTimer = setTimeout(() => {
        autoCompileTimer = null;
        if (modal.style.display === 'block' && !isPlaying && !isRecording) {
          compileScenes({ silentFlash: true });
        }
      }, 650);
    };

    const getCode = () => (cm ? cm.getValue() : (d2Textarea ? d2Textarea.value : ''));
    const setCode = (val) => {
      if (cm) cm.setValue(val || '');
      else if (d2Textarea) d2Textarea.value = val || '';
    };

    const setStatus = (msg, isError) => {
      if (statusText) {
        statusText.textContent = msg;
        statusText.style.color = isError ? '#f87171' : '#cbd5e1';
      }
    };

    const showError = (msg) => {
      if (!errorBanner) return;
      if (msg) {
        errorBanner.textContent = msg;
        errorBanner.style.display = 'block';
      } else {
        errorBanner.style.display = 'none';
        errorBanner.textContent = '';
      }
    };

    const getStageOpts = () => ({
      boardStyle: boardStyleSel ? boardStyleSel.value : 'slate',
      voice: voiceSel ? voiceSel.value : 'kokoro:am_michael',
      rate: rateSel ? rateSel.value : '+0%',
      layout: layoutSel ? layoutSel.value : 'tala',
      sketch: sketchToggle ? sketchToggle.checked : true,
      showPen: penToggle ? penToggle.checked : true,
      showCaptions: captionsToggle ? captionsToggle.checked : true,
      showSceneBadge: sceneBadgeToggle ? sceneBadgeToggle.checked : true
    });

    const EDITOR_FONTS = {
      courier: "'Courier New', Courier, monospace",
      mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
      consolas: "Consolas, 'Liberation Mono', Menlo, Courier, monospace",
      fira: "'Fira Code', 'JetBrains Mono', Consolas, monospace"
    };

    const readSharedEditorPrefs = () => {
      let fontSize = 13;
      let fontKey = 'courier';
      let lineWrap = false;
      let vimMode = false;
      try {
        const s = parseInt(localStorage.getItem('ctlabs_graphviz_font_size'), 10);
        if (!isNaN(s) && s >= 10 && s <= 26) fontSize = s;
        const f = localStorage.getItem('ctlabs_graphviz_font_family');
        if (f && EDITOR_FONTS[f]) fontKey = f;
        const w = localStorage.getItem('ctlabs_graphviz_line_wrap');
        if (w !== null) lineWrap = (w === 'true');
        const v = localStorage.getItem('ctlabs_graphviz_vim_mode');
        vimMode = (v !== null) ? (v === 'true') : (localStorage.getItem('ctlabs_md_vim_mode') === 'true');
      } catch (_) {}
      return { fontSize, fontKey, lineWrap, vimMode };
    };

    const applyEditorPrefs = () => {
      const prefs = readSharedEditorPrefs();
      const fontStack = EDITOR_FONTS[prefs.fontKey] || EDITOR_FONTS.courier;
      if (wrapToggle) wrapToggle.checked = prefs.lineWrap;
      if (vimToggle) vimToggle.checked = prefs.vimMode;
      if (fontFamilySel) fontFamilySel.value = prefs.fontKey;
      if (fontSizeLabel) fontSizeLabel.textContent = `${prefs.fontSize}px`;
      if (cm) {
        cm.setOption('lineWrapping', prefs.lineWrap);
        cm.setOption('keyMap', prefs.vimMode ? 'vim' : 'default');
        const wrapper = cm.getWrapperElement();
        if (wrapper) {
          wrapper.style.fontSize = `${prefs.fontSize}px`;
          wrapper.style.fontFamily = fontStack;
          wrapper.querySelectorAll('.CodeMirror-line, .CodeMirror-linenumber, .CodeMirror-lines').forEach((el) => {
            el.style.fontFamily = fontStack;
          });
        }
        cm.refresh();
      }
      if (!prefs.vimMode && vimModeEl) vimModeEl.textContent = '';
    };

    const initEditor = () => {
      if (cm) {
        applyEditorPrefs();
        return;
      }
      if (!d2Textarea || typeof CodeMirror === 'undefined') return;
      const prefs = readSharedEditorPrefs();

      cm = CodeMirror.fromTextArea(d2Textarea, {
        mode: (CodeMirror.modes && CodeMirror.modes.dot) ? 'dot' : 'text/plain',
        theme: 'material-ocean',
        lineNumbers: true,
        lineWrapping: prefs.lineWrap,
        tabSize: 2,
        indentWithTabs: false,
        viewportMargin: 10,
        gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
        foldGutter: true,
        foldOptions: { scanUp: true },
        keyMap: prefs.vimMode ? 'vim' : 'default',
        extraKeys: {
          'Ctrl-S': () => saveScript(),
          'Cmd-S': () => saveScript(),
          'Ctrl-Enter': () => compileScenes(),
          'Cmd-Enter': () => compileScenes(),
          'Ctrl-Q': (ed) => ed.foldCode(ed.getCursor(), { scanUp: true }),
          'Cmd-Q': (ed) => ed.foldCode(ed.getCursor(), { scanUp: true })
        }
      });
      window.wbCodeEditor = cm;
      cm.setSize('100%', '100%');
      cm.on('vim-mode-change', (e) => {
        if (vimModeEl) vimModeEl.textContent = e && e.mode ? `-- ${e.mode.toUpperCase()} --` : '';
      });
      cm.on('change', (_inst, changeObj) => {
        if (changeObj && changeObj.origin !== 'setValue') {
          scheduleAutoCompile();
        }
      });
      if (typeof CodeMirror.Vim !== 'undefined' && typeof CodeMirror.Vim.unmap === 'function') {
        try { CodeMirror.Vim.unmap('<C-c>', 'insert'); } catch (_) {}
      }
      applyEditorPrefs();
    };

    const switchTab = (tab) => {
      const isScript = tab === 'script';
      if (panelScript) panelScript.style.display = isScript ? 'flex' : 'none';
      if (panelScenes) panelScenes.style.display = isScript ? 'none' : 'flex';
      if (tabScript) {
        tabScript.style.background = isScript ? '#0284c7' : 'transparent';
        tabScript.style.color = isScript ? '#ffffff' : '#cbd5e1';
      }
      if (tabScenes) {
        tabScenes.style.background = !isScript ? '#0284c7' : 'transparent';
        tabScenes.style.color = !isScript ? '#ffffff' : '#cbd5e1';
      }
      if (isScript && cm) setTimeout(() => cm.refresh(), 20);
      if (!isScript) renderScenesCards();
    };

    // Keep `# @scene <key> | <text>` (and legacy `# @step <key> | <text>`) comments synced with per-scene narration cards
    const updateSceneNarrationInCode = (sceneKey, isRoot, newText) => {
      const clean = (newText || '').replace(/[\r\n]+/g, ' ').trim();
      const lines = getCode().split('\n');
      const escapedKey = sceneKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`^(\\s*)#\\s*@(?:scene|step)\\s+${escapedKey}(\\s*\\[[^\\]]+\\])?\\s*[|:]\\s*.*$`, 'i');
      let replaced = false;
      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(re);
        if (m) {
          const indent = m[1] || '';
          const mod = m[2] || '';
          lines[i] = clean ? `${indent}# @scene ${sceneKey}${mod} | ${clean}` : (mod ? `${indent}# @scene ${sceneKey}${mod} |` : '');
          replaced = true;
          break;
        }
      }
      if (!replaced && clean) {
        if (isRoot) {
          lines.unshift(`# @scene ${sceneKey} | ${clean}`);
        } else {
          const blockRe = new RegExp(`^(\\s*)(?:["']?${escapedKey}["']?)\\s*:\\s*\\{`);
          let inserted = false;
          for (let i = 0; i < lines.length; i++) {
            const m = lines[i].match(blockRe);
            if (m) {
              lines.splice(i, 0, `${m[1]}# @scene ${sceneKey} | ${clean}`);
              inserted = true;
              break;
            }
          }
          if (!inserted) lines.unshift(`# @scene ${sceneKey} | ${clean}`);
        }
      }
      setCode(lines.join('\n'));
    };

    // Update `# @clear` / `# @from <ref>` inside a scene block in the D2 script
    const updateSceneStartFromInCode = (sceneKey, newMode) => {
      const lines = getCode().split('\n');
      const escapedKey = sceneKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      // Clear any inline `[clear]` / `[from: ...]` modifier on the scene's `# @scene` comment
      const hdrRe = new RegExp(`^(\\s*#\\s*@(?:scene|step)\\s+${escapedKey})\\s*\\[[^\\]]+\\](\\s*[|:].*)$`, 'i');
      for (let i = 0; i < lines.length; i++) {
        if (hdrRe.test(lines[i])) {
          lines[i] = lines[i].replace(hdrRe, '$1$2');
        }
      }

      // Locate `<sceneKey>: {` inside the top-level `scenes: {` (or `steps: {`) block
      const blockStartRe = new RegExp(`^(\\s*)(?:["']?${escapedKey}["']?)\\s*:\\s*\\{`);
      let depth = 0;
      let inScenes = false;
      let scenesDepth = 0;
      let startLine = -1;
      let endLine = -1;
      let blockIndent = '  ';

      for (let i = 0; i < lines.length; i++) {
        const code = lines[i].replace(/#.*$/, '');
        const opens = (code.match(/\{/g) || []).length;
        const closes = (code.match(/\}/g) || []).length;

        if (!inScenes) {
          if (depth === 0 && /^\s*(?:scenes|steps)\s*:\s*\{/.test(code)) {
            inScenes = true;
            scenesDepth = 1;
            depth = Math.max(0, opens - closes);
            if (depth < scenesDepth) inScenes = false;
          } else {
            depth = Math.max(0, depth + opens - closes);
          }
          continue;
        }

        if (startLine < 0) {
          if (depth === scenesDepth) {
            const m = code.match(blockStartRe);
            if (m) {
              startLine = i;
              blockIndent = m[1] || '  ';
              const nextDepth = Math.max(0, depth + opens - closes);
              if (nextDepth <= scenesDepth) {
                endLine = i;
                break;
              }
              depth = nextDepth;
              continue;
            }
          }
          depth = Math.max(0, depth + opens - closes);
          if (depth < scenesDepth) inScenes = false;
        } else {
          const nextDepth = Math.max(0, depth + opens - closes);
          if (nextDepth <= scenesDepth) {
            endLine = i;
            break;
          }
          depth = nextDepth;
        }
      }

      if (startLine < 0) return;

      // Expand single-line scene block if needed before inserting a directive
      if (endLine === startLine && newMode !== 'prev') {
        const m = lines[startLine].match(/^(\s*[^:]+:\s*\{)(.*)(\}\s*)$/);
        if (m) {
          const innerIndent = blockIndent + '  ';
          const directive = newMode === 'blank' ? `${innerIndent}# @clear` : `${innerIndent}# @from ${newMode}`;
          const innerCode = m[2].trim() ? `${innerIndent}${m[2].trim()}` : null;
          const replacement = innerCode ? [m[1], directive, innerCode, `${blockIndent}}`] : [m[1], directive, `${blockIndent}}`];
          lines.splice(startLine, 1, ...replacement);
          setCode(lines.join('\n'));
          compileScenes({ silentFlash: true });
          return;
        }
      }

      // Remove existing `# @clear`, `# @blank`, `# @from ...` lines at the block's top level
      let localDepth = 0;
      const toRemove = [];
      for (let i = startLine + 1; i < endLine; i++) {
        if (localDepth === 0 && /^\s*#\s*(?:@(?:clear|blank)\b|@from\s+[a-zA-Z0-9_.-]+\b)/i.test(lines[i])) {
          toRemove.push(i);
        }
        const code = lines[i].replace(/#.*$/, '');
        localDepth = Math.max(0, localDepth + (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length);
      }
      for (let k = toRemove.length - 1; k >= 0; k--) {
        lines.splice(toRemove[k], 1);
      }

      // Insert new directive right after `<sceneKey>: {` if not continuing from previous
      if (newMode === 'blank') {
        lines.splice(startLine + 1, 0, `${blockIndent}  # @clear`);
      } else if (newMode && newMode !== 'prev') {
        lines.splice(startLine + 1, 0, `${blockIndent}  # @from ${newMode}`);
      }

      setCode(lines.join('\n'));
      compileScenes({ silentFlash: true });
    };

    const renderScenePills = (activeIdx = -1) => {
      activeSceneIdx = activeIdx;
      if (!scenePills) return;
      scenePills.innerHTML = '';
      compiledScenes.forEach((sc, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isActive = idx === activeIdx;
        const isNumericKey = /^\d+$/.test(String(sc.key || ''));
        const baseLabel = (!sc.isRoot && sc.key && !isNumericKey)
          ? `Scene ${idx + 1}: ${sc.key}`
          : `Scene ${idx + 1}`;
        let iconHtml = '';
        if (!sc.isRoot && sc.startFrom === 'blank') {
          iconHtml = ' <i class="fas fa-eraser" style="font-size: 0.85em; color: #fbbf24;"></i>';
          btn.title = `${baseLabel} (Blank board)`;
        } else if (!sc.isRoot && sc.startFrom && sc.startFrom !== 'prev') {
          const refIdx = compiledScenes.findIndex(c => c.key === sc.startFrom);
          const refLabel = refIdx >= 0 ? `Scene ${refIdx + 1}` : sc.startFrom;
          iconHtml = ' <i class="fas fa-undo" style="font-size: 0.82em; color: #c084fc;"></i>';
          btn.title = `${baseLabel} (Starts from ${refLabel})`;
        } else {
          btn.title = baseLabel;
        }
        btn.innerHTML = `${baseLabel}${iconHtml}`;
        btn.style.cssText = `height: 24px; padding: 0 9px; border-radius: 999px; font-size: 0.74em; font-weight: 600; cursor: pointer; border: 1px solid ${isActive ? '#38bdf8' : '#475569'}; background: ${isActive ? '#0284c7' : '#0f172a'}; color: ${isActive ? '#ffffff' : '#cbd5e1'}; display: inline-flex; align-items: center; gap: 4px;`;
        btn.addEventListener('click', () => {
          stopPlayback();
          if (ctx) {
            renderSceneFrame(ctx, canvas.width, canvas.height, sc, idx, compiledScenes.length, 1, getStageOpts());
            renderScenePills(idx);
          }
        });
        scenePills.appendChild(btn);
      });
    };

    const fetchTtsAudioBytes = async (text, voice, rate) => {
      const cleanText = String(text || '').trim();
      const resp = await fetch('/recordings/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, voice, rate })
      });
      if (!resp.ok) {
        let msg = `TTS HTTP ${resp.status}`;
        try {
          const j = await resp.json();
          if (j && j.error) msg = j.error;
        } catch (_) {}
        throw new Error(msg);
      }
      const hdrTimings = resp.headers.get('X-TTS-Timings');
      if (hdrTimings) {
        try {
          const parsed = JSON.parse(hdrTimings);
          if (Array.isArray(parsed) && parsed.length > 0) {
            wbTtsTimingsMap.set(`${voice}|${rate}|${cleanText}`, parsed);
          }
        } catch (_) {}
      }
      return await resp.arrayBuffer();
    };

    const renderScenesCards = () => {
      if (!scenesList) return;
      scenesList.innerHTML = '';
      if (compiledScenes.length === 0) {
        scenesList.innerHTML = '<div style="padding: 16px; color: #94a3b8; text-align: center; font-size: 0.85em;">Click <strong>Compile</strong> to extract whiteboard scenes from your D2 script.</div>';
        return;
      }

      compiledScenes.forEach((sc, idx) => {
        const card = document.createElement('div');
        card.style.cssText = 'background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 10px; display: flex; flex-direction: column; gap: 6px;';
        const newCount = sc.primitives.filter(p => p.isNew).length;

        const hdr = document.createElement('div');
        hdr.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px;';
        const sceneNum = idx + 1;
        const subtitle = sc.isRoot
          ? '<span style="color: #94a3b8; font-weight: 400;">(Base Board)</span>'
          : (String(sc.key) !== String(sceneNum)
            ? `<span style="color: #94a3b8; font-weight: 400;">(${sc.key})</span>`
            : '');
        hdr.innerHTML = `<div style="font-weight: 700; font-size: 0.82em; color: #38bdf8;">Scene ${sceneNum} ${subtitle} <span style="color: #64748b; font-weight: 400;">&middot; ${newCount} drawn</span></div>`;

        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display: flex; gap: 6px;';

        const previewSceneBtn = document.createElement('button');
        previewSceneBtn.type = 'button';
        previewSceneBtn.innerHTML = '<i class="fas fa-eye"></i>';
        previewSceneBtn.title = 'Jump canvas to this scene';
        previewSceneBtn.style.cssText = 'padding: 2px 7px; border-radius: 4px; border: 1px solid #475569; background: #0f172a; color: #cbd5e1; font-size: 0.76em; cursor: pointer;';
        previewSceneBtn.addEventListener('click', () => {
          stopPlayback();
          if (ctx) {
            renderSceneFrame(ctx, canvas.width, canvas.height, sc, idx, compiledScenes.length, 1, getStageOpts());
            renderScenePills(idx);
          }
        });

        const testTtsBtn = document.createElement('button');
        testTtsBtn.type = 'button';
        testTtsBtn.innerHTML = '<i class="fas fa-volume-up"></i> Test Voice';
        testTtsBtn.style.cssText = 'padding: 2px 8px; border-radius: 4px; border: 1px solid #0284c7; background: rgba(2, 132, 199, 0.2); color: #38bdf8; font-size: 0.74em; font-weight: 600; cursor: pointer;';
        testTtsBtn.addEventListener('click', async () => {
          const text = (sc.narration || '').trim();
          if (!text) return;
          const opts = getStageOpts();
          if (opts.voice === 'none') {
            setStatus('Voice is set to Silent', true);
            return;
          }
          testTtsBtn.disabled = true;
          try {
            setStatus(`Synthesizing Scene ${idx + 1} voice...`);
            const ab = await fetchTtsAudioBytes(text, opts.voice, opts.rate);
            const blobUrl = URL.createObjectURL(new Blob([ab]));
            const audio = new Audio(blobUrl);
            audio.onended = () => URL.revokeObjectURL(blobUrl);
            await audio.play();
            setStatus(`Playing Scene ${idx + 1} voice`);
          } catch (err) {
            setStatus(`TTS error: ${err.message}`, true);
          } finally {
            testTtsBtn.disabled = false;
          }
        });

        btnRow.appendChild(previewSceneBtn);
        btnRow.appendChild(testTtsBtn);
        hdr.appendChild(btnRow);

        const ta = document.createElement('textarea');
        ta.rows = 2;
        ta.placeholder = 'Spoken narration for this scene (leave blank for silent scene)...';
        ta.value = sc.narration || '';
        ta.style.cssText = 'width: 100%; box-sizing: border-box; background: #0f172a; border: 1px solid #475569; border-radius: 4px; color: #f8fafc; padding: 6px 8px; font-size: 0.8em; resize: vertical; outline: none;';
        ta.addEventListener('input', () => {
          sc.narration = ta.value;
          updateSceneNarrationInCode(sc.key, sc.isRoot, ta.value);
        });

        card.appendChild(hdr);

        if (!sc.isRoot) {
          const baseRow = document.createElement('div');
          baseRow.style.cssText = 'display: flex; align-items: center; gap: 6px; font-size: 0.75em; color: #94a3b8;';
          const lbl = document.createElement('span');
          lbl.innerHTML = '<i class="fas fa-layer-group" style="color: #64748b; margin-right: 3px;"></i>Start from:';
          lbl.style.flexShrink = '0';

          const baseSel = document.createElement('select');
          baseSel.style.cssText = 'flex: 1; background: #0f172a; border: 1px solid #475569; border-radius: 4px; color: #cbd5e1; padding: 2px 6px; font-size: 0.98em; cursor: pointer; outline: none;';

          const optPrev = document.createElement('option');
          optPrev.value = 'prev';
          optPrev.textContent = `Previous scene (Scene ${idx})`;
          baseSel.appendChild(optPrev);

          const optBlank = document.createElement('option');
          optBlank.value = 'blank';
          optBlank.textContent = 'Blank board (# @clear)';
          baseSel.appendChild(optBlank);

          for (let j = 0; j < idx; j++) {
            // Skip j === idx - 1 since `Previous scene` already represents it cleanly
            if (j === idx - 1) continue;
            const earlier = compiledScenes[j];
            const optRef = document.createElement('option');
            optRef.value = earlier.key;
            optRef.textContent = `Scene ${j + 1}${earlier.isRoot ? ' (Base)' : ''}`;
            baseSel.appendChild(optRef);
          }

          const currentMode = sc.startFrom || 'prev';
          if (currentMode === 'prev' || currentMode === 'blank') {
            baseSel.value = currentMode;
          } else {
            const matchIdx = compiledScenes.findIndex(c => c.key === currentMode);
            if (matchIdx === idx - 1) {
              baseSel.value = 'prev';
            } else if (matchIdx >= 0) {
              baseSel.value = currentMode;
            } else {
              baseSel.value = 'prev';
            }
          }

          baseSel.addEventListener('change', () => {
            updateSceneStartFromInCode(sc.key, baseSel.value);
          });

          baseRow.appendChild(lbl);
          baseRow.appendChild(baseSel);
          card.appendChild(baseRow);
        }

        card.appendChild(ta);
        scenesList.appendChild(card);
      });
    };

    const compileScenes = async ({ silentFlash = false } = {}) => {
      if (autoCompileTimer) {
        clearTimeout(autoCompileTimer);
        autoCompileTimer = null;
      }
      if (compileFlashTimer) {
        clearTimeout(compileFlashTimer);
        compileFlashTimer = null;
      }
      stopPlayback();
      showError('');
      const src = getCode();
      if (!src.trim()) {
        showError('Enter a D2 diagram script to compile.');
        return false;
      }

      const opts = getStageOpts();
      const style = BOARD_STYLES[opts.boardStyle] || BOARD_STYLES.slate;
      setStatus('Compiling D2 scenes...');
      if (compileBtn) {
        compileBtn.disabled = true;
        compileBtn.style.background = '#0369a1';
        compileBtn.style.borderColor = '#0284c7';
        compileBtn.innerHTML = '<i class="fas fa-sync-alt fa-spin"></i> Compiling...';
      }

      try {
        const resp = await fetch('/recordings/whiteboard/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: src,
            layout: opts.layout,
            theme: style.d2Theme,
            sketch: opts.sketch,
            walkthrough: getActiveWalkthroughSlug()
          })
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          showError(data.error || `Compile failed (HTTP ${resp.status})`);
          setStatus('Compile failed', true);
          return false;
        }

        const rawScenes = Array.isArray(data.scenes) ? data.scenes : (Array.isArray(data.steps) ? data.steps : []);
        const parsed = [];
        for (let i = 0; i < rawScenes.length; i++) {
          const s = rawScenes[i];
          const geom = await parseSvgScene(s.svg);
          parsed.push({
            key: s.key,
            isRoot: typeof s.is_root === 'boolean' ? s.is_root : (i === 0),
            startFrom: s.start_from || (i === 0 ? 'blank' : 'prev'),
            target: s.target,
            narration: s.narration || '',
            svg: s.svg,
            vb: geom.vb,
            primitives: geom.primitives
          });
        }
        markIncrementalPrimitives(parsed);
        compiledScenes = parsed;
        isDirty = false;

        if (scenesBadge) scenesBadge.textContent = String(compiledScenes.length);
        const targetIdx = (activeSceneIdx >= 0 && activeSceneIdx < compiledScenes.length)
          ? activeSceneIdx
          : compiledScenes.length - 1;
        renderScenePills(targetIdx);
        renderScenesCards();

        if (ctx && compiledScenes.length > 0) {
          renderSceneFrame(ctx, canvas.width, canvas.height, compiledScenes[targetIdx], targetIdx, compiledScenes.length, 1, opts);
        }
        setStatus(`Compiled ${compiledScenes.length} scene${compiledScenes.length === 1 ? '' : 's'}`);
        if (compileBtn && !silentFlash) {
          compileBtn.style.background = '#059669';
          compileBtn.style.borderColor = '#10b981';
          compileBtn.innerHTML = '<i class="fas fa-check"></i> Compiled';
          compileFlashTimer = setTimeout(() => {
            compileFlashTimer = null;
            compileBtn.style.background = '#0369a1';
            compileBtn.style.borderColor = '#0284c7';
            compileBtn.innerHTML = COMPILE_BTN_DEFAULT_HTML;
          }, 1100);
        }
        return true;
      } catch (err) {
        showError(err.message || 'Compile error');
        setStatus('Compile error', true);
        return false;
      } finally {
        if (compileBtn) {
          compileBtn.disabled = false;
          if (!compileFlashTimer) {
            compileBtn.style.background = '#0369a1';
            compileBtn.style.borderColor = '#0284c7';
            compileBtn.innerHTML = COMPILE_BTN_DEFAULT_HTML;
          }
        }
      }
    };

    const stopPlayback = () => {
      stopFlag = true;
      isPlaying = false;
      if (activeRafId) {
        cancelAnimationFrame(activeRafId);
        activeRafId = null;
      }
      if (activeRecorder && activeRecorder.state === 'recording') {
        try { activeRecorder.stop(); } catch (_) {}
      }
      activeRecorder = null;
      if (activeAudioCtx) {
        try { activeAudioCtx.close(); } catch (_) {}
        activeAudioCtx = null;
      }
      isRecording = false;
      if (playBtn) playBtn.disabled = false;
      if (recordSaveBtn) recordSaveBtn.disabled = false;
      if (recordSaveLabel) recordSaveLabel.textContent = (editingVideoId && !editingIsLive) ? 'Re-Render Video (.webm)' : 'Export Video (.webm)';
    };

    const runTimeline = async ({ record = false, recordMode = 'notebook' } = {}) => {
      if (isPlaying || isRecording) {
        stopPlayback();
        return;
      }
      const ok = (compiledScenes.length > 0 && !isDirty) ? true : await compileScenes({ silentFlash: true });
      if (!ok || compiledScenes.length === 0) return;

      stopFlag = false;
      isPlaying = true;
      isRecording = record;
      showError('');
      if (playBtn) playBtn.disabled = true;
      if (recordSaveBtn) recordSaveBtn.disabled = true;
      if (record && recordSaveLabel) recordSaveLabel.textContent = 'Synthesizing TTS...';

      const opts = getStageOpts();
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtxClass();
      activeAudioCtx = audioCtx;
      if (audioCtx.state === 'suspended') {
        try { await audioCtx.resume(); } catch (_) {}
      }

      // 1. Synthesize & decode TTS audio buffers for all narrated scenes
      const sceneBuffers = [];
      try {
        for (let i = 0; i < compiledScenes.length; i++) {
          if (stopFlag) return;
          const sc = compiledScenes[i];
          const text = (sc.narration || '').trim();
          if (text && opts.voice !== 'none') {
            setStatus(`Synthesizing TTS (${i + 1}/${compiledScenes.length})...`);
            const ab = await fetchTtsAudioBytes(text, opts.voice, opts.rate);
            const buf = await audioCtx.decodeAudioData(ab.slice(0));
            sceneBuffers.push(buf);
          } else {
            sceneBuffers.push(null);
          }
        }
      } catch (err) {
        showError(`TTS synthesis failed: ${err.message}`);
        setStatus('TTS failed', true);
        stopPlayback();
        return;
      }

      if (stopFlag) return;

      // 2. Setup MediaRecorder if recording .webm
      let mediaDest = null;
      let recorder = null;
      const chunks = [];
      let recorderDonePromise = null;

      if (record) {
        if (recordSaveLabel) recordSaveLabel.textContent = 'Recording...';
        mediaDest = audioCtx.createMediaStreamDestination();

        // Keep an almost-silent oscillator attached so the audio track stays active
        // even during silent pauses or between narrated scenes
        const keepAliveOsc = audioCtx.createOscillator();
        const keepAliveGain = audioCtx.createGain();
        keepAliveGain.gain.value = 0.00001;
        keepAliveOsc.connect(keepAliveGain);
        keepAliveGain.connect(mediaDest);
        keepAliveOsc.start();

        const canvasStream = canvas.captureStream(30);
        const tracks = [...canvasStream.getVideoTracks(), ...mediaDest.stream.getAudioTracks()];
        const combined = new MediaStream(tracks);

        const mimeCandidates = [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm'
        ];
        const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
        recorder = new MediaRecorder(combined, mimeType ? { mimeType, videoBitsPerSecond: 3500000 } : { videoBitsPerSecond: 3500000 });
        activeRecorder = recorder;

        recorderDonePromise = new Promise((resolve) => {
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
          };
          recorder.onstop = () => {
            try { keepAliveOsc.stop(); } catch (_) {}
            resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
          };
        });
        recorder.start(250);
      }

      // 3. Play each scene sequentially with synchronized stroke reveal + TTS audio
      const totalStartMs = performance.now();
      for (let idx = 0; idx < compiledScenes.length; idx++) {
        if (stopFlag) break;
        const sc = compiledScenes[idx];
        const buf = sceneBuffers[idx];
        const sceneDurSec = buf ? Math.max(buf.duration + 0.65, 2.2) : 3.2;
        const drawDurSec = buf ? Math.min(sceneDurSec * 0.78, Math.max(1.4, buf.duration * 0.85)) : 2.2;

        renderScenePills(idx);
        setStatus(`${record ? 'Recording' : 'Playing'} Scene ${idx + 1} / ${compiledScenes.length}...`);

        let srcNode = null;
        if (buf) {
          srcNode = audioCtx.createBufferSource();
          srcNode.buffer = buf;
          srcNode.connect(audioCtx.destination);
          if (mediaDest) srcNode.connect(mediaDest);
          srcNode.start();
        }

        await new Promise((resolve) => {
          const t0 = performance.now();
          const penState = { ready: false, x: 0, y: 0, lift: 0 };
          const tick = (now) => {
            if (stopFlag) {
              if (srcNode) { try { srcNode.stop(); } catch (_) {} }
              resolve();
              return;
            }
            const elapsedSec = (now - t0) / 1000;
            const drawFrac = Math.min(1, elapsedSec / Math.max(0.25, drawDurSec));
            const speechDur = buf ? Math.max(0.25, buf.duration) : Math.max(0.25, sceneDurSec - 0.35);
            const speechFrac = Math.min(1, elapsedSec / speechDur);
            const tKey = `${opts.voice}|${opts.rate}|${(sc.narration || '').trim()}`;
            const speechMeta = { speechSec: Math.min(speechDur, elapsedSec), speechDur, timings: wbTtsTimingsMap.get(tKey) || null };
            renderSceneFrame(ctx, canvas.width, canvas.height, sc, idx, compiledScenes.length, drawFrac, opts, penState, speechFrac, speechMeta);
            if (elapsedSec >= sceneDurSec) {
              resolve();
            } else {
              activeRafId = requestAnimationFrame(tick);
            }
          };
          activeRafId = requestAnimationFrame(tick);
        });
      }

      // Short final hold on finished whiteboard
      if (!stopFlag && compiledScenes.length > 0) {
        const lastIdx = compiledScenes.length - 1;
        await new Promise((resolve) => {
          const t0 = performance.now();
          const holdTick = (now) => {
            if (stopFlag || (now - t0) >= 800) { resolve(); return; }
            renderSceneFrame(ctx, canvas.width, canvas.height, compiledScenes[lastIdx], lastIdx, compiledScenes.length, 1, opts, null, 1);
            activeRafId = requestAnimationFrame(holdTick);
          };
          activeRafId = requestAnimationFrame(holdTick);
        });
      }

      const totalDurationSec = Math.max(1, (performance.now() - totalStartMs) / 1000);

      if (record && recorder && !stopFlag) {
        setStatus('Finalizing WebM video...');
        if (recordSaveLabel) recordSaveLabel.textContent = recordMode === 'download' ? 'Downloading...' : 'Uploading...';
        recorder.stop();
        const webmBlob = await recorderDonePromise;

        if (lastWebmUrl) URL.revokeObjectURL(lastWebmUrl);
        lastWebmUrl = URL.createObjectURL(webmBlob);
        if (downloadWebmBtn) downloadWebmBtn.style.display = 'inline-flex';

        const title = (titleInput && titleInput.value.trim()) || 'Whiteboard Animation';
        const safeSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'whiteboard';

        if (recordMode === 'download') {
          const a = document.createElement('a');
          a.href = lastWebmUrl;
          a.download = `${safeSlug}.webm`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setStatus(`Exported "${safeSlug}.webm" (${totalDurationSec.toFixed(1)}s)`);
          stopPlayback();
          return;
        }

        try {
          const fd = new FormData();
          fd.append('video', webmBlob, `${safeSlug}.webm`);
          fd.append('title', title);
          fd.append('duration', totalDurationSec.toFixed(2));
          fd.append('walkthrough', getActiveWalkthroughSlug());
          const afterId = getActiveRecordingId();
          if (afterId) fd.append('after_id', afterId);
          if (editingVideoId && !editingIsLive) fd.append('replace_id', editingVideoId);
          fd.append('whiteboard_source', getCode());
          fd.append('whiteboard_config', JSON.stringify(opts));

          const upResp = await fetch('/recordings/upload-video', { method: 'POST', body: fd });
          const upData = await upResp.json();
          if (!upResp.ok || !upData.ok) {
            throw new Error(upData.error || `Upload failed (HTTP ${upResp.status})`);
          }

          clearDraft();
          setStatus(`Saved "${title}" (${totalDurationSec.toFixed(1)}s) to notebook!`);
          stopPlayback();
          modal.style.display = 'none';
          const targetUrl = `/demo?walkthrough=${encodeURIComponent(upData.walkthrough || getActiveWalkthroughSlug())}&recording=${encodeURIComponent(upData.id)}`;
          window.location.href = targetUrl;
          return;
        } catch (err) {
          showError(`Save failed: ${err.message}`);
          setStatus('Upload failed (local .webm download available)', true);
        }
      } else if (!stopFlag) {
        setStatus(`Preview finished (${totalDurationSec.toFixed(1)}s)`);
      }

      stopPlayback();
    };

    const saveScript = async ({ closeAfter = false } = {}) => {
      if (isSavingScript) return false;
      const src = getCode();
      if (!src.trim()) {
        showError('Enter a D2 diagram script before saving.');
        setStatus('Nothing to save', true);
        return false;
      }

      isSavingScript = true;
      if (saveFlashTimer) {
        clearTimeout(saveFlashTimer);
        saveFlashTimer = null;
      }
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.style.background = '#0369a1';
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
      }

      const title = (titleInput && titleInput.value.trim()) || 'Whiteboard Explainer';
      const opts = getStageOpts();

      try {
        if (editingVideoId) {
          const resp = await fetch(`/recordings/${encodeURIComponent(editingVideoId)}/whiteboard`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              walkthrough: getActiveWalkthroughSlug(),
              title,
              source: src,
              config: opts
            })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            throw new Error(data.error || `Save failed (HTTP ${resp.status})`);
          }
          await compileScenes({ silentFlash: true });
          if (editingIsLive) {
            setStatus(`Saved Live Whiteboard "${title}"`);
            if (window.WhiteboardLivePlayer && typeof window.WhiteboardLivePlayer.reloadIfActive === 'function') {
              window.WhiteboardLivePlayer.reloadIfActive(editingVideoId, title);
            }
          } else {
            setStatus('Saved script to video sidecar (Export Video to update .webm)');
          }
        } else {
          const wk = getActiveWalkthroughSlug() || 'default';
          const resp = await fetch(`/walkthroughs/${encodeURIComponent(wk)}/whiteboard`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title,
              source: src,
              config: opts,
              after_id: getActiveRecordingId()
            })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            throw new Error(data.error || `Save failed (HTTP ${resp.status})`);
          }
          editingVideoId = data.id;
          editingIsLive = true;
          createdLiveStepId = data.id;
          clearDraft();
          await compileScenes({ silentFlash: true });
          setStatus(`Saved Live Whiteboard "${title}" to notebook!`);
        }

        if (saveBtn) {
          saveBtn.style.background = '#059669';
          saveBtn.innerHTML = '<i class="fas fa-check"></i> Saved';
          saveFlashTimer = setTimeout(() => {
            saveFlashTimer = null;
            saveBtn.style.background = '#0284c7';
            saveBtn.innerHTML = currentSaveBtnHtml();
          }, 1200);
        }

        if (closeAfter) {
          closeModal();
        }
        return true;
      } catch (err) {
        showError(err.message || 'Save failed');
        setStatus(`Save failed: ${err.message}`, true);
        if (saveBtn) {
          saveBtn.style.background = '#0284c7';
          saveBtn.innerHTML = currentSaveBtnHtml();
        }
        return false;
      } finally {
        isSavingScript = false;
        if (saveBtn) saveBtn.disabled = false;
      }
    };

    const openModal = ({ title = null, source = null, config = null, replaceId = null, isLive = false } = {}) => {
      editingVideoId = replaceId || null;
      editingIsLive = !!isLive;
      createdLiveStepId = null;
      if (recordSaveLabel) recordSaveLabel.textContent = (editingVideoId && !editingIsLive) ? 'Re-Render Video (.webm)' : 'Export Video (.webm)';
      if (saveFlashTimer) {
        clearTimeout(saveFlashTimer);
        saveFlashTimer = null;
      }
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.style.background = '#0284c7';
        saveBtn.innerHTML = currentSaveBtnHtml();
      }

      modal.style.display = 'block';
      initEditor();

      let effTitle = title;
      let effSource = source;
      let effConfig = config;
      let restoredDraft = false;

      if (!editingVideoId && (effSource === null || effSource === undefined)) {
        const draft = readDraft();
        if (draft) {
          effTitle = effTitle || draft.title;
          effSource = draft.source;
          effConfig = effConfig || draft.config;
          restoredDraft = true;
        }
      }

      if (effTitle && titleInput) titleInput.value = effTitle;
      if (effConfig && typeof effConfig === 'object') {
        if (effConfig.boardStyle && boardStyleSel) boardStyleSel.value = effConfig.boardStyle;
        if (effConfig.voice && voiceSel) voiceSel.value = effConfig.voice;
        if (effConfig.rate && rateSel) rateSel.value = effConfig.rate;
        if (effConfig.layout && layoutSel) layoutSel.value = effConfig.layout;
        if (typeof effConfig.sketch === 'boolean' && sketchToggle) sketchToggle.checked = effConfig.sketch;
        if (typeof effConfig.showPen === 'boolean' && penToggle) penToggle.checked = effConfig.showPen;
        if (typeof effConfig.showCaptions === 'boolean' && captionsToggle) captionsToggle.checked = effConfig.showCaptions;
        if (sceneBadgeToggle) sceneBadgeToggle.checked = (effConfig.showSceneBadge !== false);
      } else if (sceneBadgeToggle) {
        sceneBadgeToggle.checked = true;
      }

      if (effSource !== null && effSource !== undefined) {
        setCode(effSource);
      } else if (!getCode().trim()) {
        const def = WB_TEMPLATES.arch_explainer;
        if (titleInput && !effTitle) titleInput.value = def.title;
        setCode(def.source);
      }

      switchTab('script');
      setTimeout(() => {
        if (cm) cm.refresh();
        compileScenes().then((ok) => {
          if (ok && restoredDraft) setStatus('Restored saved draft');
        });
      }, 40);
    };

    const openFromVideo = async (videoId) => {
      if (!videoId) return;
      try {
        const resp = await fetch(`/recordings/${encodeURIComponent(videoId)}/whiteboard?walkthrough=${encodeURIComponent(getActiveWalkthroughSlug())}`);
        const data = await resp.json();
        if (data && data.ok && data.whiteboard && data.whiteboard.source) {
          openModal({
            title: data.title || 'Whiteboard Animation',
            source: data.whiteboard.source,
            config: data.whiteboard.config || {},
            replaceId: videoId,
            isLive: !!data.is_live
          });
        } else {
          openModal();
        }
      } catch (_) {
        openModal();
      }
    };

    // ---- Snippet & Icon Insertion Helpers ----
    const escapeHtmlInline = (str) => String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const escapeAttrInline = (str) => escapeHtmlInline(str)
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

    const getNextSceneNumber = () => {
      const maxNumericKey = compiledScenes.reduce((max, sc) => {
        const n = /^\d+$/.test(String(sc.key || '')) ? parseInt(sc.key, 10) : 0;
        return Math.max(max, n);
      }, 0);
      return Math.max(2, compiledScenes.length + 1, maxNumericKey + 1);
    };

    const insertTextAtCursor = (rawText) => {
      if (!rawText) return;
      const text = String(rawText).replace(/\n+$/, '');
      if (panelScript && panelScript.style.display === 'none') {
        switchTab('script');
      }

      if (cm) {
        const doc = cm.getDoc();
        const cursor = doc.getCursor();
        const lineText = doc.getLine(cursor.line) || '';
        const indentMatch = lineText.match(/^(\s*)/);
        const baseIndent = indentMatch ? indentMatch[1] : '';
        const indentedText = baseIndent
          ? text.split('\n').map((ln, i) => (i === 0 ? ln : (ln ? baseIndent + ln : ''))).join('\n')
          : text;
        const hasNextLine = cursor.line < doc.lastLine();
        const suffix = (lineText.trim() === '' && hasNextLine) ? '' : '\n';
        doc.replaceRange(indentedText + suffix, cursor);
        cm.focus();
      } else if (d2Textarea) {
        const start = d2Textarea.selectionStart || 0;
        const end = d2Textarea.selectionEnd || 0;
        const current = d2Textarea.value;
        const after = current.substring(end);
        const suffix = after.startsWith('\n') ? '' : '\n';
        d2Textarea.value = current.substring(0, start) + text + suffix + after;
        d2Textarea.selectionStart = d2Textarea.selectionEnd = start + text.length + suffix.length;
        d2Textarea.focus();
        scheduleAutoCompile();
      }
    };

    const insertWbSnippet = (snippetKey) => {
      const raw = WB_SNIPPETS[snippetKey];
      if (!raw) return;
      if (snippetsMenu) snippetsMenu.style.display = 'none';

      if (raw === '__DYNAMIC_SCENE_PREV__') {
        appendNewScene('prev');
        return;
      }
      if (raw === '__DYNAMIC_SCENE_CLEAR__') {
        appendNewScene('blank');
        return;
      }
      if (raw === '__DYNAMIC_SCENE_FROM__') {
        appendNewScene('root');
        return;
      }
      insertTextAtCursor(raw);
    };

    const filterWbSnippets = () => {
      if (!snippetsList) return;
      const q = (snippetsSearch ? snippetsSearch.value.trim().toLowerCase() : '');
      const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
      const items = Array.from(snippetsList.querySelectorAll('.wb-snippet-item'));
      items.forEach((btn) => {
        const hay = `${btn.textContent || ''} ${btn.dataset.snippet || ''}`.toLowerCase();
        const match = tokens.length === 0 || tokens.every(t => hay.includes(t));
        btn.style.display = match ? 'flex' : 'none';
      });
      // Hide empty category headers when filtering
      const cats = Array.from(snippetsList.querySelectorAll('.wb-snippet-cat'));
      cats.forEach((hdr) => {
        let el = hdr.nextElementSibling;
        let anyVisible = false;
        while (el && !el.classList.contains('wb-snippet-cat')) {
          if (el.classList.contains('wb-snippet-item') && el.style.display !== 'none') {
            anyVisible = true;
            break;
          }
          el = el.nextElementSibling;
        }
        hdr.style.display = anyVisible ? 'block' : 'none';
      });
    };

    // ---- New Whiteboard / Template Picker Modal ----
    const wbNewPreviewCache = new Map();
    let wbNewPreviewSeq = 0;
    let wbNewMode = 'create'; // 'create' | 'apply'
    let wbNewUserEditedTitle = false;
    let wbNewCachedScenes = [];

    const renderWbNewPreviewScene = (idx) => {
      if (!wbNewPreviewSvg || !wbNewCachedScenes.length) return;
      const safeIdx = Math.max(0, Math.min(wbNewCachedScenes.length - 1, idx));
      const sc = wbNewCachedScenes[safeIdx];
      let cleanSvg = String(sc.svg || '');
      cleanSvg = cleanSvg.replace(/<svg\b([^>]*)>/i, (_m, attrs) => {
        return `<svg ${attrs} style="max-width: 100%; max-height: 100%; width: 100%; height: 100%; object-fit: contain; display: block; margin: auto;">`;
      });
      wbNewPreviewSvg.innerHTML = cleanSvg;
      if (wbNewPreviewStatus) {
        wbNewPreviewStatus.textContent = `Scene ${safeIdx + 1} / ${wbNewCachedScenes.length}`;
      }
      if (wbNewPreviewNarration) {
        const narr = (sc.narration || '').trim();
        wbNewPreviewNarration.innerHTML = narr
          ? `<span style="color: #c084fc; font-weight: 600;">Scene ${safeIdx + 1}:</span> ${escapeHtmlInline(narr)}`
          : `<span style="color: #64748b; font-style: italic;">Scene ${safeIdx + 1} (no narration)</span>`;
      }
      if (wbNewPreviewScenes) {
        wbNewPreviewScenes.innerHTML = '';
        wbNewCachedScenes.forEach((item, i) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          const isActive = i === safeIdx;
          const badgeIcon = (!item.is_root && item.start_from === 'blank')
            ? ' <i class="fas fa-eraser" style="font-size: 0.85em; color: #fbbf24;"></i>'
            : ((!item.is_root && item.start_from && item.start_from !== 'prev')
              ? ' <i class="fas fa-undo" style="font-size: 0.82em; color: #c084fc;"></i>'
              : '');
          btn.innerHTML = `Scene ${i + 1}${badgeIcon}`;
          btn.style.cssText = `height: 22px; padding: 0 8px; border-radius: 999px; font-size: 0.72em; font-weight: 600; cursor: pointer; border: 1px solid ${isActive ? '#38bdf8' : '#475569'}; background: ${isActive ? '#0284c7' : '#0f172a'}; color: ${isActive ? '#ffffff' : '#cbd5e1'}; display: inline-flex; align-items: center; gap: 4px;`;
          btn.addEventListener('click', () => renderWbNewPreviewScene(i));
          wbNewPreviewScenes.appendChild(btn);
        });
      }
    };

    const updateWbNewTemplatePreview = async () => {
      if (!wbNewModal || wbNewModal.style.display === 'none') return;
      const tplKey = (wbNewTemplateSelect && wbNewTemplateSelect.value) || 'arch_explainer';
      const tpl = WB_TEMPLATES[tplKey] || WB_TEMPLATES.arch_explainer;
      const boardKey = (wbNewThemeSelect && wbNewThemeSelect.value) || 'slate';
      const layoutKey = (wbNewLayoutSelect && wbNewLayoutSelect.value) || 'tala';
      const sketchOn = wbNewSketchToggle ? wbNewSketchToggle.checked : true;
      const style = BOARD_STYLES[boardKey] || BOARD_STYLES.slate;

      if (wbNewTemplateDesc) {
        wbNewTemplateDesc.textContent = tpl.desc || 'Multi-scene D2 whiteboard animation template.';
      }
      if (wbNewPreviewContainer) {
        wbNewPreviewContainer.style.background = style.bg;
      }

      const cacheKey = `${tplKey}:${layoutKey}:${boardKey}:${sketchOn ? '1' : '0'}`;
      if (wbNewPreviewCache.has(cacheKey)) {
        if (wbNewPreviewLoading) wbNewPreviewLoading.style.display = 'none';
        wbNewCachedScenes = wbNewPreviewCache.get(cacheKey);
        renderWbNewPreviewScene(wbNewCachedScenes.length - 1);
        return;
      }

      if (wbNewPreviewLoading) wbNewPreviewLoading.style.display = 'flex';
      if (wbNewPreviewStatus) wbNewPreviewStatus.textContent = 'Rendering...';
      const seq = ++wbNewPreviewSeq;

      try {
        const resp = await fetch('/recordings/whiteboard/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: tpl.source,
            layout: layoutKey,
            theme: style.d2Theme,
            sketch: sketchOn,
            walkthrough: getActiveWalkthroughSlug()
          })
        });
        const data = await resp.json();
        if (seq !== wbNewPreviewSeq) return;
        if (wbNewPreviewLoading) wbNewPreviewLoading.style.display = 'none';

        const rawScenes = Array.isArray(data.scenes) ? data.scenes : (Array.isArray(data.steps) ? data.steps : []);
        if (resp.ok && data.ok && rawScenes.length > 0) {
          wbNewPreviewCache.set(cacheKey, rawScenes);
          wbNewCachedScenes = rawScenes;
          renderWbNewPreviewScene(rawScenes.length - 1);
        } else {
          if (wbNewPreviewStatus) wbNewPreviewStatus.textContent = 'Error';
          if (wbNewPreviewScenes) wbNewPreviewScenes.innerHTML = '';
          if (wbNewPreviewNarration) wbNewPreviewNarration.textContent = '';
          if (wbNewPreviewSvg) {
            wbNewPreviewSvg.innerHTML = `<div style="color: #ef4444; font-size: 0.8em; text-align: center; padding: 12px;"><i class="fas fa-exclamation-triangle" style="font-size: 1.4em; display: block; margin-bottom: 6px;"></i>${escapeHtmlInline(data.error || 'Preview failed')}</div>`;
          }
        }
      } catch (err) {
        if (seq !== wbNewPreviewSeq) return;
        if (wbNewPreviewLoading) wbNewPreviewLoading.style.display = 'none';
        if (wbNewPreviewStatus) wbNewPreviewStatus.textContent = 'Error';
        if (wbNewPreviewSvg) {
          wbNewPreviewSvg.innerHTML = `<div style="color: #ef4444; font-size: 0.8em; text-align: center; padding: 12px;">${escapeHtmlInline(err.message || 'Preview error')}</div>`;
        }
      }
    };

    const dismissWbNewModal = () => {
      if (wbNewModal) wbNewModal.style.display = 'none';
    };

    const openNewModal = ({ mode = 'create' } = {}) => {
      if (!wbNewModal) {
        openModal();
        return;
      }
      wbNewMode = mode === 'apply' ? 'apply' : 'create';
      wbNewUserEditedTitle = (wbNewMode === 'apply' && titleInput && titleInput.value.trim().length > 0);

      if (wbNewModalTitle) {
        wbNewModalTitle.textContent = wbNewMode === 'apply'
          ? 'Choose Whiteboard Template'
          : 'Create New Whiteboard Animation';
      }
      if (wbNewModalCreateLabel) {
        wbNewModalCreateLabel.textContent = wbNewMode === 'apply' ? 'Apply Template' : 'Create Whiteboard';
      }
      if (wbNewError) {
        wbNewError.style.display = 'none';
        wbNewError.textContent = '';
      }

      const defaultTplKey = (wbNewTemplateSelect && WB_TEMPLATES[wbNewTemplateSelect.value])
        ? wbNewTemplateSelect.value
        : 'arch_explainer';
      if (wbNewTemplateSelect) wbNewTemplateSelect.value = defaultTplKey;
      const tpl = WB_TEMPLATES[defaultTplKey] || WB_TEMPLATES.arch_explainer;

      if (wbNewTitleInput) {
        wbNewTitleInput.value = (wbNewMode === 'apply' && titleInput && titleInput.value.trim())
          ? titleInput.value.trim()
          : tpl.title;
      }
      if (wbNewThemeSelect) {
        wbNewThemeSelect.value = (wbNewMode === 'apply' && boardStyleSel) ? boardStyleSel.value : 'slate';
      }
      if (wbNewLayoutSelect) {
        wbNewLayoutSelect.value = (wbNewMode === 'apply' && layoutSel) ? layoutSel.value : (tpl.layout || 'tala');
      }
      if (wbNewSketchToggle) {
        if (wbNewMode === 'apply' && sketchToggle) {
          wbNewSketchToggle.checked = sketchToggle.checked;
        } else {
          wbNewSketchToggle.checked = (tpl.sketch !== undefined) ? !!tpl.sketch : true;
        }
      }

      if (wbNewDraftRow) {
        const hasDraft = (wbNewMode === 'create' && !!readDraft());
        wbNewDraftRow.style.display = hasDraft ? 'flex' : 'none';
      }

      wbNewModal.style.display = 'block';
      updateWbNewTemplatePreview();
      setTimeout(() => {
        if (wbNewTitleInput) {
          wbNewTitleInput.focus();
          wbNewTitleInput.select();
        }
      }, 40);
    };

    const confirmWbNewModal = () => {
      const tplKey = (wbNewTemplateSelect && wbNewTemplateSelect.value) || 'arch_explainer';
      const tpl = WB_TEMPLATES[tplKey] || WB_TEMPLATES.arch_explainer;
      const chosenTitle = (wbNewTitleInput && wbNewTitleInput.value.trim()) || tpl.title || 'Whiteboard Explainer';
      const chosenTheme = (wbNewThemeSelect && wbNewThemeSelect.value) || 'slate';
      const chosenLayout = (wbNewLayoutSelect && wbNewLayoutSelect.value) || 'tala';
      const chosenSketch = wbNewSketchToggle ? wbNewSketchToggle.checked : true;

      dismissWbNewModal();

      if (wbNewMode === 'apply') {
        if (titleInput) titleInput.value = chosenTitle;
        if (boardStyleSel) boardStyleSel.value = chosenTheme;
        if (layoutSel) layoutSel.value = chosenLayout;
        if (sketchToggle) sketchToggle.checked = chosenSketch;
        setCode(tpl.source);
        compileScenes();
      } else {
        openModal({
          title: chosenTitle,
          source: tpl.source,
          config: {
            boardStyle: chosenTheme,
            layout: chosenLayout,
            sketch: chosenSketch,
            showPen: true,
            showCaptions: true,
            showSceneBadge: true
          }
        });
      }
    };

    // Event bindings
    if (triggerBtn) {
      triggerBtn.addEventListener('click', () => {
        const dd = document.getElementById('record-dropdown-menu');
        if (dd) dd.style.display = 'none';
        openNewModal({ mode: 'create' });
      });
    }

    if (templatesBtn) {
      templatesBtn.addEventListener('click', () => {
        openNewModal({ mode: 'apply' });
      });
    }

    if (wbNewTitleInput) {
      wbNewTitleInput.addEventListener('input', () => {
        wbNewUserEditedTitle = true;
      });
      wbNewTitleInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          confirmWbNewModal();
        }
      });
    }

    if (wbNewTemplateSelect) {
      wbNewTemplateSelect.addEventListener('change', () => {
        const tpl = WB_TEMPLATES[wbNewTemplateSelect.value];
        if (tpl) {
          if (!wbNewUserEditedTitle && wbNewTitleInput) {
            wbNewTitleInput.value = tpl.title;
          }
          if (wbNewSketchToggle && tpl.sketch !== undefined) {
            wbNewSketchToggle.checked = !!tpl.sketch;
          }
          if (wbNewLayoutSelect && tpl.layout) {
            wbNewLayoutSelect.value = tpl.layout;
          }
        }
        updateWbNewTemplatePreview();
      });
    }

    [wbNewThemeSelect, wbNewLayoutSelect, wbNewSketchToggle].forEach((el) => {
      if (el) el.addEventListener('change', updateWbNewTemplatePreview);
    });

    if (wbNewModalCreate) wbNewModalCreate.addEventListener('click', confirmWbNewModal);
    if (wbNewModalCancel) wbNewModalCancel.addEventListener('click', dismissWbNewModal);
    if (wbNewModalClose) wbNewModalClose.addEventListener('click', dismissWbNewModal);
    if (wbNewModal) {
      wbNewModal.addEventListener('click', (e) => {
        if (e.target === wbNewModal) dismissWbNewModal();
      });
    }
    if (wbNewResumeDraftBtn) {
      wbNewResumeDraftBtn.addEventListener('click', () => {
        dismissWbNewModal();
        openModal();
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', closeModal);
    }

    // Modal-level Ctrl+S / Ctrl+Shift+S / Esc capture
    window.addEventListener('keydown', (e) => {
      if (wbNewModal && wbNewModal.style.display === 'block') {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          dismissWbNewModal();
        }
        return;
      }
      if (modal.style.display !== 'block') return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        saveScript();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        if (snippetsMenu) {
          if (iconsMenu) iconsMenu.style.display = 'none';
          const isOpen = snippetsMenu.style.display === 'block';
          snippetsMenu.style.display = isOpen ? 'none' : 'block';
          if (!isOpen && snippetsSearch) {
            snippetsSearch.value = '';
            filterWbSnippets();
            setTimeout(() => snippetsSearch.focus(), 20);
          }
        }
      } else if (e.key === 'Escape') {
        if (snippetsMenu && snippetsMenu.style.display === 'block') {
          e.preventDefault();
          e.stopPropagation();
          snippetsMenu.style.display = 'none';
        } else if (iconsMenu && iconsMenu.style.display === 'block') {
          e.preventDefault();
          e.stopPropagation();
          iconsMenu.style.display = 'none';
        }
      }
    }, true);

    // Snippets Dropdown bindings
    if (snippetsBtn && snippetsMenu) {
      snippetsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (iconsMenu) iconsMenu.style.display = 'none';
        const isOpen = snippetsMenu.style.display === 'block';
        snippetsMenu.style.display = isOpen ? 'none' : 'block';
        if (!isOpen && snippetsSearch) {
          snippetsSearch.value = '';
          filterWbSnippets();
          setTimeout(() => snippetsSearch.focus(), 20);
        }
      });
      document.addEventListener('mousedown', (e) => {
        if (snippetsMenu.style.display === 'block' && snippetsWrapper && !snippetsWrapper.contains(e.target)) {
          snippetsMenu.style.display = 'none';
        }
      }, true);
      if (snippetsSearch) {
        snippetsSearch.addEventListener('input', filterWbSnippets);
        snippetsSearch.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const firstVis = snippetsList && Array.from(snippetsList.querySelectorAll('.wb-snippet-item')).find(b => b.style.display !== 'none');
            if (firstVis) insertWbSnippet(firstVis.dataset.snippet);
          }
        });
      }
      if (snippetsList) {
        snippetsList.addEventListener('click', (e) => {
          const item = e.target.closest('.wb-snippet-item');
          if (!item) return;
          e.stopPropagation();
          insertWbSnippet(item.dataset.snippet);
        });
      }
    }

    // D2 Icons Picker bindings
    if (iconsBtn && iconsMenu) {
      let wbIconsList = null;
      let wbIconsCategory = 'all';

      const renderWbIconsGrid = () => {
        if (!iconsGrid) return;
        if (!wbIconsList) {
          iconsGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 18px; text-align: center; color: #94a3b8; font-size: 0.8em;">Loading icons...</div>';
          return;
        }
        const q = (iconsSearch ? iconsSearch.value.trim().toLowerCase() : '');
        const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
        const filtered = wbIconsList.filter((ic) => {
          if (wbIconsCategory !== 'all' && ic.category !== wbIconsCategory) return false;
          if (tokens.length === 0) return true;
          const hay = `${ic.name} ${ic.subcategory} ${ic.category}`.toLowerCase();
          return tokens.every(t => hay.includes(t));
        });
        if (filtered.length === 0) {
          iconsGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 18px; text-align: center; color: #94a3b8; font-size: 0.8em;">No matching D2 icons</div>';
          return;
        }
        const slice = filtered.slice(0, 150);
        iconsGrid.innerHTML = slice.map((ic) => {
          const url = `https://icons.d2lang.com/${ic.path}`;
          const title = `${ic.subcategory} — ${ic.name}`;
          return `<button type="button" class="wb-icon-cell" data-url="${escapeAttrInline(url)}" data-name="${escapeAttrInline(ic.name)}" data-sub="${escapeAttrInline(ic.subcategory)}" title="${escapeAttrInline(title)}" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 5px 3px; background: rgba(255,255,255,0.92); border: 1px solid #475569; border-radius: 5px; cursor: pointer; min-width: 0; transition: border-color 0.12s, transform 0.1s;"><img loading="lazy" src="${escapeAttrInline(url)}" alt="${escapeAttrInline(ic.name)}" style="width: 26px; height: 26px; object-fit: contain; pointer-events: none;" /><span style="font-size: 0.65em; color: #0f172a; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: center; pointer-events: none;">${escapeHtmlInline(ic.name)}</span></button>`;
        }).join('') + (filtered.length > slice.length ? `<div style="grid-column: 1 / -1; text-align: center; font-size: 0.72em; color: #94a3b8; padding: 4px;">Showing ${slice.length} of ${filtered.length} icons — refine search</div>` : '');
      };

      const ensureWbIconsLoaded = async () => {
        if (wbIconsList) return;
        try {
          const res = await fetch('/recordings/d2/icons', { credentials: 'same-origin' });
          const data = await res.json();
          if (Array.isArray(data)) {
            wbIconsList = data;
            renderWbIconsGrid();
          }
        } catch (_) {
          if (iconsGrid) {
            iconsGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 16px; text-align: center; color: #fca5a5; font-size: 0.8em;">Failed to load icon catalog</div>';
          }
        }
      };

      iconsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (snippetsMenu) snippetsMenu.style.display = 'none';
        const isOpen = iconsMenu.style.display === 'block';
        iconsMenu.style.display = isOpen ? 'none' : 'block';
        if (!isOpen) {
          renderWbIconsGrid();
          ensureWbIconsLoaded();
          setTimeout(() => { if (iconsSearch) iconsSearch.focus(); }, 20);
        }
      });

      document.addEventListener('mousedown', (e) => {
        if (iconsMenu.style.display === 'block' && iconsWrapper && !iconsWrapper.contains(e.target)) {
          iconsMenu.style.display = 'none';
        }
      }, true);

      if (iconsSearch) iconsSearch.addEventListener('input', renderWbIconsGrid);

      if (iconsCats) {
        iconsCats.addEventListener('click', (e) => {
          const btn = e.target.closest('.wb-icon-cat-btn');
          if (!btn) return;
          e.stopPropagation();
          wbIconsCategory = btn.dataset.cat || 'all';
          iconsCats.querySelectorAll('.wb-icon-cat-btn').forEach((b) => {
            const active = b === btn;
            b.style.background = active ? '#0284c7' : '#0f172a';
            b.style.borderColor = active ? '#38bdf8' : '#475569';
            b.style.color = active ? '#ffffff' : '#cbd5e1';
            b.style.fontWeight = active ? '600' : '400';
          });
          renderWbIconsGrid();
        });
      }

      if (iconsGrid) {
        iconsGrid.addEventListener('mouseover', (e) => {
          const cell = e.target.closest('.wb-icon-cell');
          if (cell && iconsFooterPreview) {
            iconsFooterPreview.textContent = `${cell.dataset.sub} / ${cell.dataset.name}`;
          }
        });
        const insertWbIcon = (cell, rawUrlOnly) => {
          const url = cell.dataset.url;
          if (!url) return;
          iconsMenu.style.display = 'none';
          insertTextAtCursor(rawUrlOnly ? url : `icon: "${url}"`);
        };
        iconsGrid.addEventListener('click', (e) => {
          const cell = e.target.closest('.wb-icon-cell');
          if (!cell) return;
          e.stopPropagation();
          insertWbIcon(cell, false);
        });
        iconsGrid.addEventListener('contextmenu', (e) => {
          const cell = e.target.closest('.wb-icon-cell');
          if (!cell) return;
          e.preventDefault();
          e.stopPropagation();
          insertWbIcon(cell, true);
        });
      }
    }

    if (settingsBtn && settingsMenu) {
      settingsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        settingsMenu.style.display = settingsMenu.style.display === 'block' ? 'none' : 'block';
      });
      document.addEventListener('mousedown', (e) => {
        if (settingsMenu.style.display === 'block' && settingsWrapper && !settingsWrapper.contains(e.target)) {
          settingsMenu.style.display = 'none';
        }
      }, true);
    }

    if (tabScript) tabScript.addEventListener('click', () => switchTab('script'));
    if (tabScenes) tabScenes.addEventListener('click', () => switchTab('scenes'));
    if (compileBtn) compileBtn.addEventListener('click', () => compileScenes());
    if (saveBtn) saveBtn.addEventListener('click', () => saveScript());
    if (playBtn) playBtn.addEventListener('click', () => runTimeline({ record: false }));
    if (stopBtn) stopBtn.addEventListener('click', () => { stopPlayback(); setStatus('Stopped'); });
    if (recordSaveBtn) recordSaveBtn.addEventListener('click', () => runTimeline({ record: true, recordMode: 'notebook' }));

    // Right-click context menu on the Whiteboard Editor stage canvas
    if (canvas && stageCtxMenu) {
      canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (stageCtxPlayLabel) stageCtxPlayLabel.textContent = (isPlaying || isRecording) ? 'Stop Preview' : 'Play Preview';
        stageCtxMenu.style.display = 'block';
        const mw = stageCtxMenu.offsetWidth || 235;
        const mh = stageCtxMenu.offsetHeight || 190;
        const x = Math.min(e.clientX, window.innerWidth - mw - 8);
        const y = Math.min(e.clientY, window.innerHeight - mh - 8);
        stageCtxMenu.style.left = `${Math.max(8, x)}px`;
        stageCtxMenu.style.top = `${Math.max(8, y)}px`;
      });
      document.addEventListener('mousedown', (e) => {
        if (stageCtxMenu.style.display === 'block' && !stageCtxMenu.contains(e.target)) {
          hideStageCtxMenu();
        }
      }, true);
      if (stageCtxPlay) {
        stageCtxPlay.addEventListener('click', () => {
          hideStageCtxMenu();
          if (isPlaying || isRecording) {
            stopPlayback();
            setStatus('Stopped');
          } else {
            runTimeline({ record: false });
          }
        });
      }
      if (stageCtxCompile) {
        stageCtxCompile.addEventListener('click', () => {
          hideStageCtxMenu();
          compileScenes();
        });
      }
      if (stageCtxExportDownload) {
        stageCtxExportDownload.addEventListener('click', () => {
          hideStageCtxMenu();
          runTimeline({ record: true, recordMode: 'download' });
        });
      }
      if (stageCtxExportNotebook) {
        stageCtxExportNotebook.addEventListener('click', () => {
          hideStageCtxMenu();
          runTimeline({ record: true, recordMode: 'notebook' });
        });
      }
      if (stageCtxExportSource) {
        stageCtxExportSource.addEventListener('click', () => {
          hideStageCtxMenu();
          const title = (titleInput && titleInput.value.trim()) || 'Whiteboard Animation';
          const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'whiteboard';
          const payload = JSON.stringify({ title, source: getCode(), config: getStageOpts() }, null, 2);
          const blob = new Blob([payload], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${slug}.wb.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          setStatus(`Downloaded "${slug}.wb.json"`);
        });
      }
    }

    if (downloadWebmBtn) {
      downloadWebmBtn.addEventListener('click', () => {
        if (!lastWebmUrl) return;
        const a = document.createElement('a');
        const slug = ((titleInput && titleInput.value.trim()) || 'whiteboard').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        a.href = lastWebmUrl;
        a.download = `${slug}.webm`;
        a.click();
      });
    }

    const appendNewScene = (mode = 'prev') => {
      const cur = getCode();
      const nextNum = getNextSceneNumber();
      const rootKey = (compiledScenes[0] && compiledScenes[0].key) ? compiledScenes[0].key : '1';

      let directiveLine = '';
      if (mode === 'blank') {
        directiveLine = '    # @clear\n';
      } else if (mode === 'root') {
        directiveLine = `    # @from ${rootKey}\n`;
      }

      // Locate the closing brace of an existing top-level `scenes: {` (or legacy `steps: {`) block
      const lines = cur.split('\n');
      let depth = 0;
      let inScenesBlock = false;
      let scenesDepth = 0;
      let closeLineIdx = -1;
      for (let i = 0; i < lines.length; i++) {
        const code = lines[i].replace(/#.*$/, '');
        if (!inScenesBlock && depth === 0 && /^\s*(?:scenes|steps)\s*:\s*\{/.test(code)) {
          inScenesBlock = true;
          scenesDepth = depth + 1;
        }
        const opens = (code.match(/\{/g) || []).length;
        const closes = (code.match(/\}/g) || []).length;
        depth = Math.max(0, depth + opens - closes);
        if (inScenesBlock && depth < scenesDepth) {
          closeLineIdx = i;
          break;
        }
      }

      let updated;
      if (closeLineIdx >= 0) {
        const addition = `  # @scene ${nextNum} | Explain scene ${nextNum} here.\n  ${nextNum}: {\n${directiveLine}    n${nextNum}: Scene ${nextNum} Node\n  }`;
        lines.splice(closeLineIdx, 0, '', addition);
        updated = lines.join('\n');
      } else {
        updated = `${cur.trimEnd()}\n\nscenes: {\n  # @scene ${nextNum} | Explain scene ${nextNum} here.\n  ${nextNum}: {\n${directiveLine}    n${nextNum}: Scene ${nextNum} Node\n  }\n}\n`;
      }
      setCode(updated);
      compileScenes();
    };

    if (addSceneBtn) {
      addSceneBtn.addEventListener('click', () => {
        if (addSceneMenu) addSceneMenu.style.display = 'none';
        appendNewScene('prev');
      });
    }

    if (addSceneCaret && addSceneMenu) {
      addSceneCaret.addEventListener('click', (e) => {
        e.stopPropagation();
        addSceneMenu.style.display = addSceneMenu.style.display === 'block' ? 'none' : 'block';
      });
      addSceneMenu.querySelectorAll('.wb-add-scene-opt').forEach((optBtn) => {
        optBtn.addEventListener('click', () => {
          const mode = optBtn.getAttribute('data-mode') || 'prev';
          addSceneMenu.style.display = 'none';
          appendNewScene(mode);
        });
      });
      document.addEventListener('mousedown', (e) => {
        if (addSceneMenu.style.display === 'block' && addSceneWrapper && !addSceneWrapper.contains(e.target)) {
          addSceneMenu.style.display = 'none';
        }
      }, true);
    }

    if (wrapToggle) {
      wrapToggle.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_graphviz_line_wrap', wrapToggle.checked ? 'true' : 'false'); } catch (_) {}
        applyEditorPrefs();
      });
    }

    if (vimToggle) {
      vimToggle.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_graphviz_vim_mode', vimToggle.checked ? 'true' : 'false'); } catch (_) {}
        applyEditorPrefs();
      });
    }

    if (fontFamilySel) {
      fontFamilySel.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_graphviz_font_family', fontFamilySel.value); } catch (_) {}
        applyEditorPrefs();
      });
    }

    if (fontDecBtn) {
      fontDecBtn.addEventListener('click', () => {
        const cur = readSharedEditorPrefs().fontSize;
        const next = Math.max(10, cur - 1);
        try { localStorage.setItem('ctlabs_graphviz_font_size', String(next)); } catch (_) {}
        applyEditorPrefs();
      });
    }

    if (fontIncBtn) {
      fontIncBtn.addEventListener('click', () => {
        const cur = readSharedEditorPrefs().fontSize;
        const next = Math.min(26, cur + 1);
        try { localStorage.setItem('ctlabs_graphviz_font_size', String(next)); } catch (_) {}
        applyEditorPrefs();
      });
    }

    // Recompile automatically when board style / layout / sketch toggles change
    [boardStyleSel, layoutSel, sketchToggle].forEach((el) => {
      if (el) el.addEventListener('change', () => { if (modal.style.display === 'block') compileScenes(); });
    });

    // Repaint canvas immediately when caption / pen / scene indicator toggle changes
    [captionsToggle, penToggle, sceneBadgeToggle].forEach((el) => {
      if (el) {
        el.addEventListener('change', () => {
          if (!isPlaying && ctx && compiledScenes.length > 0) {
            const idx = (activeSceneIdx >= 0 && activeSceneIdx < compiledScenes.length) ? activeSceneIdx : (compiledScenes.length - 1);
            renderSceneFrame(ctx, canvas.width, canvas.height, compiledScenes[idx], idx, compiledScenes.length, 1, getStageOpts());
          }
        });
      }
    });

    // Populate TTS voice dropdown dynamically from server (Kokoro local + Edge DE)
    fetch('/recordings/tts/voices')
      .then(r => r.ok ? r.json() : null)
      .then((info) => {
        if (!info || !voiceSel) return;
        const prevVal = voiceSel.value;
        const voices = Array.isArray(info.voices) ? info.voices : [];
        if (voices.length > 0) {
          const groups = [
            { engine: 'kokoro', label: 'Local Neural (Kokoro-82M \u00B7 Offline)' },
            { engine: 'edge-tts', label: 'Edge Neural (German \u00B7 Online)' }
          ];
          voiceSel.innerHTML = '';
          groups.forEach((g) => {
            const items = voices.filter(v => v.engine === g.engine);
            if (items.length === 0) return;
            const og = document.createElement('optgroup');
            og.label = g.label;
            items.forEach((v) => {
              const opt = document.createElement('option');
              opt.value = v.id;
              opt.textContent = v.label;
              og.appendChild(opt);
            });
            voiceSel.appendChild(og);
          });
          const silentOpt = document.createElement('option');
          silentOpt.value = 'none';
          silentOpt.textContent = 'Silent (No TTS)';
          voiceSel.appendChild(silentOpt);

          const hasPrev = prevVal && Array.from(voiceSel.options).some(o => o.value === prevVal);
          if (hasPrev) {
            voiceSel.value = prevVal;
          } else if (info.default_voice && Array.from(voiceSel.options).some(o => o.value === info.default_voice)) {
            voiceSel.value = info.default_voice;
          }
        }
      })
      .catch(() => {});

    window.WhiteboardAnimator = {
      open: openModal,
      openNew: openNewModal,
      openFromVideo: openFromVideo,
      close: closeModal,
      compile: compileScenes,
      saveScript: saveScript,
      stop: stopPlayback
    };

    // ---- Inline Real-Time Live Whiteboard Player (`.wb.json` steps) ----
    // Shares `#video-stage`, `#video-annotations-overlay`, and `#video-annotations-tray`
    // via an HTML5-media-compatible virtual adapter (`mediaAdapter`), giving Live
    // Whiteboards full Annotations, Audio Waveform Lane, Timeline Scrubbing,
    // Speed/Zoom/Mute controls, and native HiDPI Fullscreen scaling.
    const liveStage = document.getElementById('video-stage');
    const liveCanvas = document.getElementById('wb-live-canvas');
    const liveCtx = liveCanvas ? liveCanvas.getContext('2d') : null;
    const liveErrorEl = document.getElementById('wb-live-error');
    const liveSceneBar = document.getElementById('wb-live-scene-bar');
    const liveScenePills = document.getElementById('wb-live-scene-pills');
    const liveStatusEl = document.getElementById('wb-live-status');
    const liveCaptionsBtn = document.getElementById('wb-live-captions-btn');
    const liveEditBtn = document.getElementById('wb-live-edit-btn');

    const liveSceneCache = new Map();
    const liveTtsAudioCache = new Map(); // key: voice|rate|text -> AudioBuffer
    let liveStepId = null;
    let liveSourceText = '';
    let liveStepTitle = 'Whiteboard Animation';
    let liveLoadToken = 0;
    let liveScenes = [];
    let liveSegments = []; // [{ idx, scene, startTime, endTime, drawDurSec, audioBuf }]
    let liveTotalDuration = 10;
    let liveCurrentTime = 0;
    let liveActiveSceneIdx = 0;
    let liveOpts = {
      boardStyle: 'slate',
      voice: 'kokoro:am_michael',
      rate: '+0%',
      layout: 'tala',
      sketch: true,
      showPen: true,
      showCaptions: true,
      showSceneBadge: true
    };
    let livePlaying = false;
    let liveShowingPoster = false;
    let liveLoading = false;
    let livePendingPlay = false;
    let livePendingPlayStartTime = null;
    let liveLoadingMsg = '';
    let liveEnded = false;
    let liveMuted = false;
    let livePlaybackRate = 1;
    let liveRafId = null;
    let liveLastTickMs = 0;
    let livePenState = null;
    let liveAudioCtx = null;
    let liveGainNode = null;
    let liveActiveSource = null;
    let livePlayingSegIdx = -1;

    // Simple EventTarget-like emitter for mediaAdapter
    const mediaListeners = new Map();
    const emitMediaEvent = (type) => {
      const list = mediaListeners.get(type);
      if (!list) return;
      list.slice().forEach((fn) => {
        try { fn({ type, target: mediaAdapter }); } catch (_) {}
      });
    };

    const setLiveStatus = (msg, isErr = false) => {
      if (liveStatusEl) {
        liveStatusEl.textContent = msg;
        liveStatusEl.style.color = isErr ? '#f87171' : '#94a3b8';
      }
    };

    const setLiveError = (msg) => {
      if (!liveErrorEl) return;
      if (msg) {
        liveErrorEl.textContent = msg;
        liveErrorEl.style.display = 'block';
      } else {
        liveErrorEl.style.display = 'none';
        liveErrorEl.textContent = '';
      }
    };

    const updateLiveCaptionsUI = () => {
      if (!liveCaptionsBtn) return;
      const on = !!liveOpts.showCaptions;
      if (on) {
        liveCaptionsBtn.style.color = '#38bdf8';
        liveCaptionsBtn.style.borderColor = 'rgba(56, 189, 248, 0.5)';
        liveCaptionsBtn.style.background = 'rgba(56, 189, 248, 0.16)';
        liveCaptionsBtn.title = 'Subtitles ON — Click to turn off (C)';
      } else {
        liveCaptionsBtn.style.color = '#64748b';
        liveCaptionsBtn.style.borderColor = '#334155';
        liveCaptionsBtn.style.background = '#1e293b';
        liveCaptionsBtn.title = 'Subtitles OFF — Click to turn on (C)';
      }
    };

    const toggleLiveCaptions = () => {
      liveOpts.showCaptions = !liveOpts.showCaptions;
      updateLiveCaptionsUI();
      if (liveSegments.length > 0) {
        renderLiveAtTime(liveCurrentTime, livePlaying ? livePenState : null);
      }
    };

    const ensureLiveAudioCtx = () => {
      if (!liveAudioCtx) {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtxClass) return null;
        liveAudioCtx = new AudioCtxClass();
        liveGainNode = liveAudioCtx.createGain();
        liveGainNode.gain.value = liveMuted ? 0 : 1;
        liveGainNode.connect(liveAudioCtx.destination);
      }
      if (liveAudioCtx.state === 'suspended') {
        liveAudioCtx.resume().catch(() => {});
      }
      return liveAudioCtx;
    };

    const stopLiveAudioNode = () => {
      if (liveActiveSource) {
        try { liveActiveSource.stop(); } catch (_) {}
        try { liveActiveSource.disconnect(); } catch (_) {}
        liveActiveSource = null;
      }
      livePlayingSegIdx = -1;
    };

    const findSegmentAtTime = (t) => {
      if (liveSegments.length === 0) return null;
      for (let i = 0; i < liveSegments.length; i++) {
        if (t < liveSegments[i].endTime || i === liveSegments.length - 1) {
          return liveSegments[i];
        }
      }
      return liveSegments[liveSegments.length - 1];
    };

    const startAudioForTime = (t) => {
      stopLiveAudioNode();
      if (!livePlaying) return;
      const seg = findSegmentAtTime(t);
      if (!seg || !seg.audioBuf) return;
      const offset = Math.max(0, t - seg.startTime);
      if (offset >= seg.audioBuf.duration - 0.03) {
        livePlayingSegIdx = seg.idx;
        return;
      }
      const actx = ensureLiveAudioCtx();
      if (!actx || !liveGainNode) return;
      try {
        const srcNode = actx.createBufferSource();
        srcNode.buffer = seg.audioBuf;
        srcNode.playbackRate.value = livePlaybackRate;
        srcNode.connect(liveGainNode);
        liveActiveSource = srcNode;
        livePlayingSegIdx = seg.idx;
        srcNode.start(0, offset);
      } catch (_) {}
    };

    const syncLiveCanvasResolution = () => {
      if (!liveCanvas || !liveStage) return false;
      if (liveCanvas.style.display === 'none') return false;
      const sw = liveStage.clientWidth || 1280;
      const sh = liveStage.clientHeight || 720;
      const ratio = 16 / 9;
      let rw = sw;
      let rh = sw / ratio;
      if (rh > sh) {
        rh = sh;
        rw = rh * ratio;
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.min(2560, Math.max(1280, Math.round(rw * dpr)));
      const targetH = Math.round(targetW / ratio);
      if (liveCanvas.width !== targetW || liveCanvas.height !== targetH) {
        liveCanvas.width = targetW;
        liveCanvas.height = targetH;
        return true;
      }
      return false;
    };

    const renderLiveAtTime = (t, penState = null) => {
      if (!liveCtx || !liveCanvas || liveSegments.length === 0) return;
      syncLiveCanvasResolution();
      const usePoster = liveShowingPoster && !livePlaying && t <= 0.001;
      const seg = usePoster ? liveSegments[liveSegments.length - 1] : findSegmentAtTime(t);
      if (!seg) return;
      const localSec = usePoster ? seg.drawDurSec : Math.max(0, t - seg.startTime);
      const drawFrac = usePoster ? 1 : Math.min(1, localSec / Math.max(0.25, seg.drawDurSec));
      const speechDur = (seg.audioBuf && seg.audioBuf.duration > 0)
        ? seg.audioBuf.duration
        : Math.max(0.25, (seg.duration || seg.drawDurSec || 2.5) - 0.35);
      const speechFrac = usePoster ? null : Math.min(1, localSec / Math.max(0.25, speechDur));
      const tKey = `${liveOpts.voice}|${liveOpts.rate}|${(seg.scene && seg.scene.narration || '').trim()}`;
      const speechMeta = usePoster ? null : { speechSec: Math.min(speechDur, localSec), speechDur, timings: wbTtsTimingsMap.get(tKey) || null };

      const scaleX = liveCanvas.width / 1280;
      const scaleY = liveCanvas.height / 720;
      liveCtx.save();
      liveCtx.scale(scaleX, scaleY);
      renderSceneFrame(liveCtx, 1280, 720, seg.scene, seg.idx, liveSegments.length, drawFrac, liveOpts, penState, speechFrac, speechMeta);
      if (liveLoading && livePendingPlay) {
        const msg = liveLoadingMsg || 'Preparing TTS audio...';
        liveCtx.save();
        liveCtx.font = '600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        const tw = liveCtx.measureText(msg).width;
        const bw = tw + 40;
        const bh = 38;
        const bx = (1280 - bw) / 2;
        const by = 22;
        liveCtx.fillStyle = 'rgba(15, 23, 42, 0.90)';
        liveCtx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
        liveCtx.lineWidth = 1.5;
        liveCtx.beginPath();
        liveCtx.roundRect ? liveCtx.roundRect(bx, by, bw, bh, 19) : liveCtx.rect(bx, by, bw, bh);
        liveCtx.fill();
        liveCtx.stroke();
        liveCtx.fillStyle = '#e9d5ff';
        liveCtx.textAlign = 'center';
        liveCtx.textBaseline = 'middle';
        liveCtx.fillText(msg, 640, by + bh / 2);
        liveCtx.restore();
      }
      liveCtx.restore();

      if (!usePoster && seg.idx !== liveActiveSceneIdx) {
        renderLiveScenePills(seg.idx);
      }
    };

    const renderLiveScenePills = (activeIdx = 0) => {
      liveActiveSceneIdx = activeIdx;
      if (!liveScenePills) return;
      liveScenePills.innerHTML = '';
      liveSegments.forEach((seg, idx) => {
        const sc = seg.scene;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'video-tl-btn';
        const isActive = idx === activeIdx;
        const isNumericKey = /^\d+$/.test(String(sc.key || ''));
        const baseLabel = (!sc.isRoot && sc.key && !isNumericKey) ? `Scene ${idx + 1}: ${sc.key}` : `Scene ${idx + 1}`;
        let iconHtml = '';
        if (!sc.isRoot && sc.startFrom === 'blank') {
          iconHtml = ' <i class="fas fa-eraser" style="font-size: 0.85em; color: #fbbf24;"></i>';
          btn.title = `${baseLabel} (Blank board)`;
        } else if (!sc.isRoot && sc.startFrom && sc.startFrom !== 'prev') {
          iconHtml = ' <i class="fas fa-undo" style="font-size: 0.82em; color: #c084fc;"></i>';
          btn.title = `${baseLabel} (Reset branch)`;
        } else {
          btn.title = baseLabel;
        }
        btn.innerHTML = `${baseLabel}${iconHtml}`;
        btn.style.cssText = `height: 22px; padding: 0 8px; border-radius: 999px; font-size: 0.82em; font-weight: 600; cursor: pointer; border: 1px solid ${isActive ? '#38bdf8' : '#334155'}; background: ${isActive ? '#0284c7' : '#1e293b'}; color: ${isActive ? '#ffffff' : '#cbd5e1'}; display: inline-flex; align-items: center; gap: 4px;`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (livePlaying) {
            mediaAdapter.currentTime = seg.startTime;
          } else {
            // Jump to completed state of that scene so it's crisp for inspection/annotation
            mediaAdapter.currentTime = Math.min(liveTotalDuration, seg.startTime + seg.drawDurSec + 0.05);
          }
          setLiveStatus(`Scene ${idx + 1} / ${liveSegments.length}`);
        });
        liveScenePills.appendChild(btn);
      });
    };

    const rebuildLiveSchedule = (audioBuffers) => {
      let cursor = 0;
      liveSegments = liveScenes.map((scene, idx) => {
        const buf = audioBuffers ? audioBuffers[idx] : null;
        const sceneDurSec = buf ? Math.max(buf.duration + 0.65, 2.2) : 3.2;
        const drawDurSec = buf ? Math.min(sceneDurSec * 0.78, Math.max(1.4, buf.duration * 0.85)) : 2.2;
        const startTime = cursor;
        cursor += sceneDurSec;
        return {
          idx,
          scene,
          startTime,
          endTime: cursor,
          drawDurSec,
          audioBuf: buf || null
        };
      });
      if (liveSegments.length > 0) {
        cursor += 0.8; // Short final hold
        liveSegments[liveSegments.length - 1].endTime = cursor;
      }
      liveTotalDuration = Math.max(1, cursor);
    };

    const buildStitchedAudioPeaks = () => {
      const buckets = 400;
      const peaks = new Float32Array(buckets);
      let maxPeak = 0;
      if (liveTotalDuration <= 0 || liveSegments.length === 0) return null;

      const bucketDur = liveTotalDuration / buckets;
      for (let b = 0; b < buckets; b++) {
        const tStart = b * bucketDur;
        const tMid = tStart + bucketDur * 0.5;
        const seg = findSegmentAtTime(tMid);
        if (!seg || !seg.audioBuf) continue;
        const localStart = Math.max(0, tStart - seg.startTime);
        const localEnd = Math.min(seg.audioBuf.duration, localStart + bucketDur);
        if (localStart >= seg.audioBuf.duration || localEnd <= localStart) continue;

        const sr = seg.audioBuf.sampleRate;
        const ch = seg.audioBuf.getChannelData(0);
        const s0 = Math.max(0, Math.floor(localStart * sr));
        const s1 = Math.min(ch.length, Math.ceil(localEnd * sr));
        const step = Math.max(1, Math.floor((s1 - s0) / 48));
        let p = 0;
        for (let i = s0; i < s1; i += step) {
          const a = Math.abs(ch[i]);
          if (a > p) p = a;
        }
        peaks[b] = p;
        if (p > maxPeak) maxPeak = p;
      }

      if (maxPeak < 0.001) return null;
      for (let b = 0; b < buckets; b++) {
        peaks[b] = Math.min(1, peaks[b] / maxPeak);
      }
      return peaks;
    };

    const stopLivePlayback = () => {
      livePlaying = false;
      livePendingPlay = false;
      livePendingPlayStartTime = null;
      if (liveRafId) {
        cancelAnimationFrame(liveRafId);
        liveRafId = null;
      }
      stopLiveAudioNode();
    };

    const tickLivePlayback = (now) => {
      if (!livePlaying) return;
      const dt = Math.min(0.1, Math.max(0, (now - liveLastTickMs) / 1000));
      liveLastTickMs = now;
      liveCurrentTime += dt * livePlaybackRate;

      if (liveCurrentTime >= liveTotalDuration) {
        liveCurrentTime = liveTotalDuration;
        liveEnded = true;
        stopLivePlayback();
        renderLiveAtTime(liveTotalDuration, null);
        setLiveStatus('Finished — press Play to replay');
        emitMediaEvent('timeupdate');
        emitMediaEvent('pause');
        emitMediaEvent('ended');
        return;
      }

      const seg = findSegmentAtTime(liveCurrentTime);
      if (seg && seg.idx !== livePlayingSegIdx) {
        livePenState = { ready: false, x: 0, y: 0, lift: 0 };
        startAudioForTime(liveCurrentTime);
        setLiveStatus(`Playing Scene ${seg.idx + 1} / ${liveSegments.length}`);
      }

      renderLiveAtTime(liveCurrentTime, livePenState);
      emitMediaEvent('timeupdate');
      liveRafId = requestAnimationFrame(tickLivePlayback);
    };

    const mediaAdapter = {
      get currentTime() { return liveCurrentTime; },
      set currentTime(val) {
        const num = Number(val);
        if (!Number.isFinite(num)) return;
        const clamped = Math.max(0, Math.min(liveTotalDuration, num));
        liveShowingPoster = false;
        liveCurrentTime = clamped;
        liveEnded = clamped >= liveTotalDuration;
        livePenState = { ready: false, x: 0, y: 0, lift: 0 };
        renderLiveAtTime(liveCurrentTime, livePlaying ? livePenState : null);
        if (livePlaying) {
          startAudioForTime(liveCurrentTime);
        }
        emitMediaEvent('seeked');
        emitMediaEvent('timeupdate');
      },
      get duration() { return liveTotalDuration; },
      get paused() { return !livePlaying; },
      get ended() { return liveEnded; },
      get seeking() { return false; },
      get muted() { return liveMuted; },
      set muted(val) {
        liveMuted = !!val;
        if (liveGainNode) {
          try { liveGainNode.gain.value = liveMuted ? 0 : 1; } catch (_) {}
        }
        emitMediaEvent('volumechange');
      },
      get volume() { return 1; },
      set volume(_v) {},
      get playbackRate() { return livePlaybackRate; },
      set playbackRate(val) {
        const spd = Math.max(0.25, Math.min(4, Number(val) || 1));
        livePlaybackRate = spd;
        if (liveActiveSource) {
          try { liveActiveSource.playbackRate.value = spd; } catch (_) {}
        }
      },
      get videoWidth() { return 1280; },
      get videoHeight() { return 720; },
      get src() { return ''; },
      get currentSrc() { return ''; },
      play() {
        // Always unlock Web Audio synchronously inside the user gesture
        ensureLiveAudioCtx();
        if (liveLoading || liveSegments.length === 0) {
          livePendingPlay = true;
          livePendingPlayStartTime = (liveSegments.length === 0 || liveShowingPoster || liveEnded || liveCurrentTime >= liveTotalDuration - 0.25) ? 0 : liveCurrentTime;
          setLiveStatus(liveLoadingMsg ? `${liveLoadingMsg} (starting soon...)` : 'Preparing TTS audio — starting soon...');
          if (liveSegments.length > 0) {
            renderLiveAtTime(liveCurrentTime, null);
          }
          return Promise.resolve();
        }
        if (liveShowingPoster || liveEnded || liveCurrentTime >= liveTotalDuration - 0.25) {
          liveCurrentTime = 0;
        }
        liveShowingPoster = false;
        livePendingPlay = false;
        livePendingPlayStartTime = null;
        liveEnded = false;
        livePlaying = true;
        livePenState = { ready: false, x: 0, y: 0, lift: 0 };
        liveLastTickMs = performance.now();
        startAudioForTime(liveCurrentTime);
        const seg = findSegmentAtTime(liveCurrentTime);
        if (seg) setLiveStatus(`Playing Scene ${seg.idx + 1} / ${liveSegments.length}`);
        emitMediaEvent('play');
        if (liveRafId) cancelAnimationFrame(liveRafId);
        liveRafId = requestAnimationFrame(tickLivePlayback);
        return Promise.resolve();
      },
      pause() {
        if (livePendingPlay) {
          livePendingPlay = false;
          livePendingPlayStartTime = null;
          setLiveStatus(liveLoadingMsg || 'Paused');
          if (liveSegments.length > 0) renderLiveAtTime(liveCurrentTime, null);
          emitMediaEvent('pause');
          return;
        }
        if (!livePlaying) return;
        stopLivePlayback();
        setLiveStatus(`Paused (Scene ${liveActiveSceneIdx + 1} / ${liveSegments.length})`);
        emitMediaEvent('pause');
      },
      addEventListener(type, fn) {
        if (!mediaListeners.has(type)) mediaListeners.set(type, []);
        const arr = mediaListeners.get(type);
        if (!arr.includes(fn)) arr.push(fn);
      },
      removeEventListener(type, fn) {
        const arr = mediaListeners.get(type);
        if (!arr) return;
        const idx = arr.indexOf(fn);
        if (idx >= 0) arr.splice(idx, 1);
      }
    };

    const loadLiveStep = async (stepId, { autoPlay = false, forceReload = false } = {}) => {
      if (!stepId || !liveCtx) return;
      stopLivePlayback();
      const token = ++liveLoadToken;
      liveStepId = stepId;
      liveLoading = true;
      livePendingPlay = !!autoPlay;
      livePendingPlayStartTime = autoPlay ? 0 : null;
      liveLoadingMsg = 'Loading whiteboard...';
      liveCurrentTime = 0;
      liveEnded = false;
      setLiveError('');
      setLiveStatus(liveLoadingMsg);

      try {
        const wk = getActiveWalkthroughSlug();
        const resp = await fetch(`/recordings/${encodeURIComponent(stepId)}/whiteboard?walkthrough=${encodeURIComponent(wk)}`);
        const data = await resp.json();
        if (!resp.ok || !data.ok || !data.whiteboard || !data.whiteboard.source) {
          throw new Error((data && data.error) || 'Whiteboard script not found');
        }
        if (token !== liveLoadToken || liveStepId !== stepId) return;

        const cfg = (data.whiteboard.config && typeof data.whiteboard.config === 'object') ? data.whiteboard.config : {};
        liveSourceText = data.whiteboard.source;
        liveStepTitle = data.title || 'Whiteboard Animation';
        liveOpts = {
          boardStyle: cfg.boardStyle || 'slate',
          voice: cfg.voice || 'kokoro:am_michael',
          rate: cfg.rate || '+0%',
          layout: cfg.layout || 'tala',
          sketch: typeof cfg.sketch === 'boolean' ? cfg.sketch : true,
          showPen: typeof cfg.showPen === 'boolean' ? cfg.showPen : true,
          showCaptions: typeof cfg.showCaptions === 'boolean' ? cfg.showCaptions : true,
          showSceneBadge: cfg.showSceneBadge !== false
        };
        updateLiveCaptionsUI();
        const style = BOARD_STYLES[liveOpts.boardStyle] || BOARD_STYLES.slate;
        const cacheKey = `${stepId}|${data.whiteboard.source}|${JSON.stringify(liveOpts)}`;

        if (!forceReload && liveSceneCache.has(cacheKey)) {
          liveScenes = liveSceneCache.get(cacheKey);
        } else {
          setLiveStatus('Compiling D2 scenes...');
          const compResp = await fetch('/recordings/whiteboard/compile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              source: data.whiteboard.source,
              layout: liveOpts.layout,
              theme: style.d2Theme,
              sketch: liveOpts.sketch,
              walkthrough: wk
            })
          });
          const compData = await compResp.json();
          if (!compResp.ok || !compData.ok) {
            throw new Error((compData && compData.error) || `Compile failed (HTTP ${compResp.status})`);
          }
          if (token !== liveLoadToken || liveStepId !== stepId) return;

          const rawScenes = Array.isArray(compData.scenes) ? compData.scenes : (Array.isArray(compData.steps) ? compData.steps : []);
          const parsed = [];
          for (let i = 0; i < rawScenes.length; i++) {
            const s = rawScenes[i];
            const geom = await parseSvgScene(s.svg);
            parsed.push({
              key: s.key,
              isRoot: typeof s.is_root === 'boolean' ? s.is_root : (i === 0),
              startFrom: s.start_from || (i === 0 ? 'blank' : 'prev'),
              target: s.target,
              narration: s.narration || '',
              svg: s.svg,
              vb: geom.vb,
              primitives: geom.primitives
            });
          }
          markIncrementalPrimitives(parsed);
          liveScenes = parsed;
          liveSceneCache.set(cacheKey, parsed);
        }

        if (token !== liveLoadToken || liveStepId !== stepId) return;

        // 1. Build initial schedule immediately so the poster canvas & timeline (at 00:00) render right away
        rebuildLiveSchedule(null);
        liveCurrentTime = 0;
        liveShowingPoster = !livePendingPlay;
        renderLiveScenePills(0);
        renderLiveAtTime(0, null);
        emitMediaEvent('loadedmetadata');

        // 2. Synthesize & decode TTS audio buffers before allowing playback to begin
        const narratedIndices = [];
        if (liveOpts.voice !== 'none') {
          liveScenes.forEach((sc, idx) => {
            if ((sc.narration || '').trim().length > 0) narratedIndices.push(idx);
          });
        }
        const hasNarration = narratedIndices.length > 0;
        if (hasNarration) {
          liveLoadingMsg = `Preparing TTS audio (1/${narratedIndices.length})...`;
          setLiveStatus(liveLoadingMsg);
          if (livePendingPlay) renderLiveAtTime(liveCurrentTime, null);

          const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
          const decodeCtx = AudioCtxClass ? new AudioCtxClass() : null;
          const audioBuffers = new Array(liveScenes.length).fill(null);
          try {
            for (let n = 0; n < narratedIndices.length; n++) {
              const i = narratedIndices[n];
              if (token !== liveLoadToken || liveStepId !== stepId) {
                if (decodeCtx) try { decodeCtx.close(); } catch (_) {}
                return;
              }
              const txt = (liveScenes[i].narration || '').trim();
              const ttsKey = `${liveOpts.voice}|${liveOpts.rate}|${txt}`;
              if (liveTtsAudioCache.has(ttsKey)) {
                audioBuffers[i] = liveTtsAudioCache.get(ttsKey);
              } else if (decodeCtx) {
                liveLoadingMsg = `Preparing TTS audio (${n + 1}/${narratedIndices.length})...`;
                setLiveStatus(livePendingPlay ? `${liveLoadingMsg} (starting soon...)` : liveLoadingMsg);
                if (livePendingPlay) renderLiveAtTime(liveCurrentTime, null);

                const ab = await fetchTtsAudioBytes(txt, liveOpts.voice, liveOpts.rate);
                if (token !== liveLoadToken || liveStepId !== stepId) {
                  try { decodeCtx.close(); } catch (_) {}
                  return;
                }
                const decoded = await decodeCtx.decodeAudioData(ab.slice(0));
                liveTtsAudioCache.set(ttsKey, decoded);
                audioBuffers[i] = decoded;
              }
            }
          } catch (ttsErr) {
            setLiveStatus(`TTS unavailable (${ttsErr.message}) — silent mode`, true);
          } finally {
            if (decodeCtx) try { decodeCtx.close(); } catch (_) {}
          }

          if (token !== liveLoadToken || liveStepId !== stepId) return;
          rebuildLiveSchedule(audioBuffers);
          liveCurrentTime = Math.min(liveCurrentTime, liveTotalDuration);
          const peaks = buildStitchedAudioPeaks();
          if (window.VideoAnnotations && typeof window.VideoAnnotations.setAudioPeaks === 'function') {
            window.VideoAnnotations.setAudioPeaks(stepId, peaks);
          }
          renderLiveScenePills(liveShowingPoster ? 0 : (findSegmentAtTime(liveCurrentTime) ? findSegmentAtTime(liveCurrentTime).idx : 0));
          emitMediaEvent('loadedmetadata');
        } else if (window.VideoAnnotations && typeof window.VideoAnnotations.setAudioPeaks === 'function') {
          window.VideoAnnotations.setAudioPeaks(stepId, null);
        }

        if (token !== liveLoadToken || liveStepId !== stepId) return;
        liveLoading = false;
        liveLoadingMsg = '';
        if (livePendingPlay) {
          const startAt = (livePendingPlayStartTime !== null) ? livePendingPlayStartTime : 0;
          livePendingPlay = false;
          livePendingPlayStartTime = null;
          liveCurrentTime = Math.max(0, Math.min(liveTotalDuration, startAt));
          mediaAdapter.play();
        } else {
          renderLiveAtTime(liveCurrentTime, null);
          setLiveStatus(`${liveSegments.length} scene${liveSegments.length === 1 ? '' : 's'} ready`);
        }
      } catch (err) {
        if (token !== liveLoadToken || liveStepId !== stepId) return;
        liveLoading = false;
        livePendingPlay = false;
        livePendingPlayStartTime = null;
        liveLoadingMsg = '';
        setLiveError(err.message || 'Failed to load whiteboard');
        setLiveStatus('Error', true);
      }
    };

    const reloadIfActive = (stepId, updatedTitle = null) => {
      if (updatedTitle && stepId) {
        const btn = document.querySelector(`.rec-item[data-id="${CSS.escape(stepId)}"]`);
        if (btn) {
          btn.setAttribute('data-title', updatedTitle);
          const tn = btn.querySelector('.item-title');
          if (tn) tn.textContent = updatedTitle;
        }
        const playerTitle = document.getElementById('player-title');
        if (playerTitle && liveStepId === stepId) playerTitle.textContent = updatedTitle;
      }
      if (liveStepId === stepId && liveCanvas && liveCanvas.style.display !== 'none') {
        loadLiveStep(stepId, { autoPlay: false, forceReload: true });
      }
    };

    if (liveCaptionsBtn) {
      updateLiveCaptionsUI();
      liveCaptionsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleLiveCaptions();
      });
    }

    // Keyboard shortcut 'C' to toggle subtitles on Live Whiteboard (when not in edit/modal/input)
    window.addEventListener('keydown', (e) => {
      if (!liveCanvas || liveCanvas.style.display === 'none') return;
      if (modal.style.display === 'block') return;
      if (document.querySelector('.w3-modal[style*="display: block"]')) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'c') {
        // Don't hijack if annotation edit toolbar is open
        const toolbar = document.getElementById('video-annotation-toolbar');
        if (toolbar && toolbar.style.display !== 'none') return;
        e.preventDefault();
        toggleLiveCaptions();
      }
    });

    if (liveEditBtn) {
      liveEditBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!liveStepId) return;
        mediaAdapter.pause();
        openFromVideo(liveStepId);
      });
    }

    // Right-click context menu on the inline Live Whiteboard player canvas
    const liveCtxMenu = document.getElementById('wb-live-context-menu');
    const liveCtxPlay = document.getElementById('wb-live-ctx-play');
    const liveCtxPlayLabel = document.getElementById('wb-live-ctx-play-label');
    const liveCtxCaptions = document.getElementById('wb-live-ctx-captions');
    const liveCtxCaptionsLabel = document.getElementById('wb-live-ctx-captions-label');
    const liveCtxEdit = document.getElementById('wb-live-ctx-edit');
    const liveCtxExport = document.getElementById('wb-live-ctx-export');
    const hideLiveCtxMenu = () => { if (liveCtxMenu) liveCtxMenu.style.display = 'none'; };

    if (liveCanvas && liveCtxMenu) {
      liveCanvas.addEventListener('contextmenu', (e) => {
        const toolbar = document.getElementById('video-annotation-toolbar');
        if (toolbar && toolbar.style.display !== 'none') return;
        e.preventDefault();
        e.stopPropagation();
        if (liveCtxPlayLabel) liveCtxPlayLabel.textContent = livePlaying ? 'Pause' : 'Play';
        if (liveCtxCaptionsLabel) liveCtxCaptionsLabel.textContent = liveOpts.showCaptions ? 'Hide Subtitles (CC)' : 'Show Subtitles (CC)';
        liveCtxMenu.style.display = 'block';
        const mw = liveCtxMenu.offsetWidth || 215;
        const mh = liveCtxMenu.offsetHeight || 160;
        const x = Math.min(e.clientX, window.innerWidth - mw - 8);
        const y = Math.min(e.clientY, window.innerHeight - mh - 8);
        liveCtxMenu.style.left = `${Math.max(8, x)}px`;
        liveCtxMenu.style.top = `${Math.max(8, y)}px`;
      });
      document.addEventListener('mousedown', (e) => {
        if (liveCtxMenu.style.display === 'block' && !liveCtxMenu.contains(e.target)) {
          hideLiveCtxMenu();
        }
      }, true);
      if (liveCtxPlay) {
        liveCtxPlay.addEventListener('click', (e) => {
          e.stopPropagation();
          hideLiveCtxMenu();
          if (livePlaying) mediaAdapter.pause();
          else mediaAdapter.play();
        });
      }
      if (liveCtxCaptions) {
        liveCtxCaptions.addEventListener('click', (e) => {
          e.stopPropagation();
          hideLiveCtxMenu();
          toggleLiveCaptions();
        });
      }
      if (liveCtxEdit) {
        liveCtxEdit.addEventListener('click', (e) => {
          e.stopPropagation();
          hideLiveCtxMenu();
          if (!liveStepId) return;
          mediaAdapter.pause();
          openFromVideo(liveStepId);
        });
      }
      if (liveCtxExport) {
        liveCtxExport.addEventListener('click', (e) => {
          e.stopPropagation();
          hideLiveCtxMenu();
          if (typeof window.openExportWhiteboardModal === 'function') {
            window.openExportWhiteboardModal();
          }
        });
      }
    }

    // Re-scale backing resolution crisply on resize and fullscreen transitions
    const onStageResize = () => {
      if (!liveCanvas || liveCanvas.style.display === 'none') return;
      if (syncLiveCanvasResolution() && liveSegments.length > 0) {
        renderLiveAtTime(liveCurrentTime, livePlaying ? livePenState : null);
      }
      if (window.VideoAnnotations && typeof window.VideoAnnotations.refreshLayout === 'function') {
        window.VideoAnnotations.refreshLayout();
      }
    };
    if (liveStage && typeof ResizeObserver !== 'undefined') {
      const liveRo = new ResizeObserver(onStageResize);
      liveRo.observe(liveStage);
    }
    document.addEventListener('fullscreenchange', () => {
      setTimeout(onStageResize, 60);
    });

    const exportLiveVideo = async ({
      mode = 'download',
      filename = null,
      includeAnnotations = true,
      onProgress = null,
      signal = null
    } = {}) => {
      if (liveSegments.length === 0) {
        throw new Error('Whiteboard scenes are not loaded yet.');
      }
      mediaAdapter.pause();

      const offCanvas = document.createElement('canvas');
      offCanvas.width = 1280;
      offCanvas.height = 720;
      const offCtx = offCanvas.getContext('2d');

      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      const recAudioCtx = new AudioCtxClass();
      if (recAudioCtx.state === 'suspended') {
        try { await recAudioCtx.resume(); } catch (_) {}
      }

      const mediaDest = recAudioCtx.createMediaStreamDestination();
      const keepAliveOsc = recAudioCtx.createOscillator();
      const keepAliveGain = recAudioCtx.createGain();
      keepAliveGain.gain.value = 0.00001;
      keepAliveOsc.connect(keepAliveGain);
      keepAliveGain.connect(mediaDest);
      keepAliveOsc.start();

      const canvasStream = offCanvas.captureStream(30);
      const combined = new MediaStream([...canvasStream.getVideoTracks(), ...mediaDest.stream.getAudioTracks()]);
      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
      ];
      const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = new MediaRecorder(combined, mimeType ? { mimeType, videoBitsPerSecond: 3500000 } : { videoBitsPerSecond: 3500000 });
      const chunks = [];
      let aborted = false;
      let activeNode = null;
      let rafId = null;

      const cleanup = () => {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        if (activeNode) { try { activeNode.stop(); } catch (_) {} activeNode = null; }
        try { keepAliveOsc.stop(); } catch (_) {}
        try { recAudioCtx.close(); } catch (_) {}
      };

      const recorderDone = new Promise((resolve) => {
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
      });

      const onAbort = () => {
        aborted = true;
        if (recorder.state === 'recording') {
          try { recorder.stop(); } catch (_) {}
        }
        cleanup();
      };
      if (signal) {
        if (signal.aborted) {
          cleanup();
          throw new Error('Export cancelled');
        }
        signal.addEventListener('abort', onAbort, { once: true });
      }

      const drawAnns = (includeAnnotations && window.VideoAnnotations && typeof window.VideoAnnotations.drawAnnotationsOnCanvas === 'function')
        ? window.VideoAnnotations.drawAnnotationsOnCanvas
        : null;

      recorder.start(250);
      const totalDur = liveTotalDuration;
      let startedSegIdx = -1;
      let penState = { ready: false, x: 0, y: 0, lift: 0 };

      try {
        await new Promise((resolve, reject) => {
          const t0 = performance.now();
          const tick = (now) => {
            if (aborted) {
              reject(new Error('Export cancelled'));
              return;
            }
            const t = Math.min(totalDur, (now - t0) / 1000);
            const seg = findSegmentAtTime(t);
            if (seg) {
              if (seg.idx !== startedSegIdx) {
                startedSegIdx = seg.idx;
                penState = { ready: false, x: 0, y: 0, lift: 0 };
                if (activeNode) { try { activeNode.stop(); } catch (_) {} activeNode = null; }
                if (seg.audioBuf) {
                  try {
                    const srcNode = recAudioCtx.createBufferSource();
                    srcNode.buffer = seg.audioBuf;
                    srcNode.connect(mediaDest);
                    activeNode = srcNode;
                    srcNode.start();
                  } catch (_) {}
                }
              }
              const localSec = Math.max(0, t - seg.startTime);
              const drawFrac = Math.min(1, localSec / Math.max(0.25, seg.drawDurSec));
              const speechDur = (seg.audioBuf && seg.audioBuf.duration > 0)
                ? seg.audioBuf.duration
                : Math.max(0.25, (seg.duration || seg.drawDurSec || 2.5) - 0.35);
              const speechFrac = Math.min(1, localSec / Math.max(0.25, speechDur));
              renderSceneFrame(offCtx, 1280, 720, seg.scene, seg.idx, liveSegments.length, drawFrac, liveOpts, penState, speechFrac);
              if (drawAnns) {
                try { drawAnns(offCtx, 1280, 720, t); } catch (_) {}
              }
            }
            if (typeof onProgress === 'function') {
              const pct = Math.min(99, Math.round((t / Math.max(0.1, totalDur)) * 100));
              onProgress(pct, t, totalDur);
            }
            if (t >= totalDur) {
              resolve();
            } else {
              rafId = requestAnimationFrame(tick);
            }
          };
          rafId = requestAnimationFrame(tick);
        });

        if (recorder.state === 'recording') recorder.stop();
        const webmBlob = await recorderDone;
        cleanup();
        if (signal) signal.removeEventListener('abort', onAbort);
        if (aborted) throw new Error('Export cancelled');
        if (typeof onProgress === 'function') onProgress(100, totalDur, totalDur);

        const cleanBase = (filename || liveStepTitle || liveStepId || 'whiteboard')
          .replace(/\.webm$/i, '')
          .replace(/[^a-zA-Z0-9_.-]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'whiteboard';

        if (mode === 'notebook') {
          const fd = new FormData();
          fd.append('video', webmBlob, `${cleanBase}.webm`);
          fd.append('title', (filename ? filename.replace(/\.webm$/i, '') : liveStepTitle) || 'Whiteboard Animation');
          fd.append('duration', totalDur.toFixed(2));
          fd.append('walkthrough', getActiveWalkthroughSlug());
          const afterId = liveStepId || getActiveRecordingId();
          if (afterId) fd.append('after_id', afterId);
          if (liveSourceText) fd.append('whiteboard_source', liveSourceText);
          fd.append('whiteboard_config', JSON.stringify(liveOpts));

          const upResp = await fetch('/recordings/upload-video', { method: 'POST', body: fd });
          const upData = await upResp.json().catch(() => ({}));
          if (!upResp.ok || !upData.ok) {
            throw new Error(upData.error || `Upload failed (HTTP ${upResp.status})`);
          }
          window.location.href = `/demo?walkthrough=${encodeURIComponent(upData.walkthrough || getActiveWalkthroughSlug())}&recording=${encodeURIComponent(upData.id)}`;
          return upData;
        }

        const url = URL.createObjectURL(webmBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cleanBase}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return { ok: true, filename: `${cleanBase}.webm` };
      } catch (err) {
        cleanup();
        if (signal) signal.removeEventListener('abort', onAbort);
        throw err;
      }
    };

    window.WhiteboardLivePlayer = {
      mediaAdapter,
      loadStep: loadLiveStep,
      reloadIfActive: reloadIfActive,
      exportVideo: exportLiveVideo,
      stop: stopLivePlayback
    };
  };

  if (document.getElementById('whiteboard-animator-modal')) {
    initWhiteboardStudio();
  } else {
    document.addEventListener('DOMContentLoaded', initWhiteboardStudio);
  }
})();
