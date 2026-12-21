import type { RoadmapId } from './schemas.ts';

export type NodeRecommendation = 'recommended' | 'alternative' | 'optional';

export interface BlueprintNode {
  key: string;
  title: string;
  subGroup?: string;
  rec?: NodeRecommendation;
  defaultNotes?: string;
}

export interface BlueprintSection {
  key: string;
  title: string;
  subtitle?: string;
  badge?: string;
  left?: BlueprintNode[];
  right?: BlueprintNode[];
  /** Optional wide multi-column group (used for Cloud Design Patterns / Reliability Patterns / NoSQL grids). */
  columns?: Array<{
    title: string;
    nodes: BlueprintNode[];
  }>;
}

export interface RoadmapBlueprint {
  id: RoadmapId;
  title: string;
  shortTitle: string;
  description: string;
  pdfPath: string;
  related: RoadmapId[];
  sections: BlueprintSection[];
}

function n(
  roadmapPrefix: string,
  key: string,
  title: string,
  extra: Omit<BlueprintNode, 'key' | 'title'> = {},
): BlueprintNode {
  return { key: `${roadmapPrefix}:${key}`, title, ...extra };
}

export const ROADMAP_BLUEPRINTS: RoadmapBlueprint[] = [
  {
    id: 'system-design',
    title: 'System Design',
    shortTitle: 'System Design',
    description:
      'Scalability, availability, caching, databases, messaging, monitoring, cloud design patterns, and reliability architecture.',
    pdfPath: '/assets/aistudio/system-design_86859eaf.pdf',
    related: ['backend', 'software-design-architecture'],
    sections: [
      {
        key: 'sd-intro',
        title: 'Introduction',
        right: [
          n('sd', 'what-is-sd', 'What is System Design?'),
          n('sd', 'how-to-approach', 'How to approach System Design?'),
        ],
      },
      {
        key: 'sd-perf-scale',
        title: 'Performance vs Scalability',
        right: [n('sd', 'latency-vs-throughput', 'Latency vs Throughput')],
      },
      {
        key: 'sd-avail-consistency',
        title: 'Availability vs Consistency',
        left: [
          n('sd', 'cap-theorem', 'CAP Theorem', { subGroup: 'Core Trade-off' }),
          n('sd', 'ap', 'AP - Availability + Partition Tolerance', { subGroup: 'Core Trade-off' }),
          n('sd', 'cp', 'CP - Consistency + Partition Tolerance', { subGroup: 'Core Trade-off' }),
        ],
        right: [
          n('sd', 'weak-consistency', 'Weak Consistency', { subGroup: 'Consistency Patterns' }),
          n('sd', 'eventual-consistency', 'Eventual Consistency', { subGroup: 'Consistency Patterns' }),
          n('sd', 'strong-consistency', 'Strong Consistency', { subGroup: 'Consistency Patterns' }),
        ],
      },
      {
        key: 'sd-availability-patterns',
        title: 'Availability Patterns',
        left: [
          n('sd', 'active-active', 'Active - Active'),
          n('sd', 'active-passive', 'Active - Passive'),
          n('sd', 'master-slave', 'Master - Slave'),
          n('sd', 'master-master', 'Master - Master'),
          n('sd', 'fail-over', 'Fail-Over'),
          n('sd', 'replication-pattern', 'Replication'),
        ],
        right: [
          n('sd', 'three-9s', '99.9% Availability - three 9s', { subGroup: 'Availability in Numbers' }),
          n('sd', 'four-9s', '99.99% Availability - four 9s', { subGroup: 'Availability in Numbers' }),
          n('sd', 'parallel-vs-seq', 'Availability in Parallel vs Sequence', { subGroup: 'Availability in Numbers' }),
        ],
      },
      {
        key: 'sd-bg-jobs',
        title: 'Background Jobs',
        left: [
          n('sd', 'event-driven-jobs', 'Event-Driven'),
          n('sd', 'schedule-driven-jobs', 'Schedule Driven'),
          n('sd', 'returning-results', 'Returning Results'),
        ],
      },
      {
        key: 'sd-dns-cdn',
        title: 'Domain Name System & CDNs',
        left: [n('sd', 'dns', 'Domain Name System')],
        right: [
          n('sd', 'cdn', 'Content Delivery Networks', { subGroup: 'CDNs' }),
          n('sd', 'pull-cdns', 'Pull CDNs', { subGroup: 'CDNs' }),
          n('sd', 'push-cdns', 'Push CDNs', { subGroup: 'CDNs' }),
        ],
      },
      {
        key: 'sd-app-layer',
        title: 'Application Layer & Load Balancers',
        left: [
          n('sd', 'microservices', 'Microservices'),
          n('sd', 'service-discovery', 'Service Discovery'),
        ],
        right: [
          n('sd', 'lb-vs-rp', 'LB vs Reverse Proxy', { subGroup: 'Load Balancers' }),
          n('sd', 'lb-algos', 'Load Balancing Algorithms', { subGroup: 'Load Balancers' }),
          n('sd', 'l7-lb', 'Layer 7 Load Balancing', { subGroup: 'Load Balancers' }),
          n('sd', 'l4-lb', 'Layer 4 Load Balancing', { subGroup: 'Load Balancers' }),
          n('sd', 'horizontal-scaling', 'Horizontal Scaling', { subGroup: 'Load Balancers' }),
        ],
      },
      {
        key: 'sd-databases',
        title: 'Databases',
        left: [
          n('sd', 'kv-store', 'Key-Value Store', { subGroup: 'NoSQL' }),
          n('sd', 'doc-store', 'Document Store', { subGroup: 'NoSQL' }),
          n('sd', 'wide-column', 'Wide Column Store', { subGroup: 'NoSQL' }),
          n('sd', 'graph-db', 'Graph Databases', { subGroup: 'NoSQL' }),
          n('sd', 'rdbms-replication', 'Replication', { subGroup: 'RDBMS' }),
          n('sd', 'rdbms-sharding', 'Sharding', { subGroup: 'RDBMS' }),
          n('sd', 'federation', 'Federation', { subGroup: 'RDBMS' }),
          n('sd', 'denormalization', 'Denormalization', { subGroup: 'RDBMS' }),
          n('sd', 'sql-tuning', 'SQL Tuning', { subGroup: 'RDBMS' }),
        ],
        right: [n('sd', 'sql-vs-nosql', 'SQL vs NoSQL')],
      },
      {
        key: 'sd-caching',
        title: 'Caching',
        right: [
          n('sd', 'refresh-ahead', 'Refresh Ahead', { subGroup: 'Strategies' }),
          n('sd', 'write-behind', 'Write-behind', { subGroup: 'Strategies' }),
          n('sd', 'write-through', 'Write-through', { subGroup: 'Strategies' }),
          n('sd', 'cache-aside', 'Cache Aside', { subGroup: 'Strategies' }),
          n('sd', 'client-caching', 'Client Caching', { subGroup: 'Types of Caching' }),
          n('sd', 'cdn-caching', 'CDN Caching', { subGroup: 'Types of Caching' }),
          n('sd', 'web-server-caching', 'Web Server Caching', { subGroup: 'Types of Caching' }),
          n('sd', 'db-caching', 'Database Caching', { subGroup: 'Types of Caching' }),
          n('sd', 'app-caching', 'Application Caching', { subGroup: 'Types of Caching' }),
        ],
      },
      {
        key: 'sd-async',
        title: 'Asynchronism',
        left: [
          n('sd', 'back-pressure', 'Back Pressure'),
          n('sd', 'task-queues', 'Task Queues'),
          n('sd', 'message-queues', 'Message Queues'),
        ],
      },
      {
        key: 'sd-comm',
        title: 'Communication',
        left: [
          n('sd', 'http', 'HTTP'),
          n('sd', 'tcp', 'TCP'),
          n('sd', 'udp', 'UDP'),
          n('sd', 'rpc', 'RPC'),
          n('sd', 'grpc', 'gRPC'),
          n('sd', 'rest', 'REST'),
          n('sd', 'graphql', 'GraphQL'),
        ],
        right: [n('sd', 'idempotent-ops', 'Idempotent Operations')],
      },
      {
        key: 'sd-antipatterns',
        title: 'Performance Antipatterns',
        left: [
          n('sd', 'improper-instantiation', 'Improper Instantiation'),
          n('sd', 'monolithic-persistence', 'Monolithic Persistence'),
          n('sd', 'noisy-neighbor', 'Noisy Neighbor'),
          n('sd', 'sync-io', 'Synchronous I/O'),
          n('sd', 'extraneous-fetching', 'Extraneous Fetching'),
        ],
        right: [
          n('sd', 'busy-database', 'Busy Database'),
          n('sd', 'busy-frontend', 'Busy Frontend'),
          n('sd', 'chatty-io', 'Chatty I/O'),
          n('sd', 'retry-storm', 'Retry Storm'),
          n('sd', 'no-caching', 'No Caching'),
        ],
      },
      {
        key: 'sd-monitoring',
        title: 'Monitoring',
        right: [
          n('sd', 'health-monitoring', 'Health Monitoring'),
          n('sd', 'availability-monitoring', 'Availability Monitoring'),
          n('sd', 'performance-monitoring', 'Performance Monitoring'),
          n('sd', 'security-monitoring', 'Security Monitoring'),
          n('sd', 'usage-monitoring', 'Usage Monitoring'),
          n('sd', 'instrumentation', 'Instrumentation'),
          n('sd', 'viz-alerts', 'Visualization & Alerts'),
        ],
      },
      {
        key: 'sd-cloud-patterns',
        title: 'Cloud Design Patterns',
        subtitle: 'Get an overview of these patterns for designing scalable cloud systems.',
        columns: [
          {
            title: 'Design & Implementation',
            nodes: [
              n('sd', 'strangler-fig', 'Strangler Fig'),
              n('sd', 'sidecar', 'Sidecar'),
              n('sd', 'static-hosting-di', 'Static Content Hosting'),
              n('sd', 'leader-election-di', 'Leader Election'),
              n('sd', 'cqrs-di', 'CQRS'),
              n('sd', 'pipes-filters-di', 'Pipes & Filters'),
              n('sd', 'ambassador', 'Ambassador'),
              n('sd', 'gateway-routing', 'Gateway Routing'),
              n('sd', 'gateway-offloading', 'Gateway Offloading'),
              n('sd', 'gateway-aggregation', 'Gateway Aggregation'),
              n('sd', 'external-config', 'External Config Store'),
              n('sd', 'compute-consolidation', 'Compute Resource Consolidation'),
              n('sd', 'bff', 'Backends for Frontend'),
              n('sd', 'anti-corruption', 'Anti-Corruption Layer'),
            ],
          },
          {
            title: 'Data Management',
            nodes: [
              n('sd', 'valet-key-dm', 'Valet Key'),
              n('sd', 'static-hosting-dm', 'Static Content Hosting'),
              n('sd', 'sharding-dm', 'Sharding'),
              n('sd', 'materialized-view', 'Materialized View'),
              n('sd', 'index-table', 'Index Table'),
              n('sd', 'event-sourcing-dm', 'Event Sourcing'),
              n('sd', 'cqrs-dm', 'CQRS'),
              n('sd', 'cache-aside-dm', 'Cache-Aside'),
            ],
          },
          {
            title: 'Messaging',
            nodes: [
              n('sd', 'sequential-convoy', 'Sequential Convoy'),
              n('sd', 'scheduler-supervisor-msg', 'Scheduling Agent Supervisor'),
              n('sd', 'queue-leveling-msg', 'Queue-based Load Leveling'),
              n('sd', 'pub-sub', 'Publisher/Subscriber'),
              n('sd', 'priority-queue', 'Priority Queue'),
              n('sd', 'pipes-filters-msg', 'Pipes and Filters'),
              n('sd', 'competing-consumers', 'Competing Consumers'),
              n('sd', 'choreography', 'Choreography'),
              n('sd', 'claim-check', 'Claim Check'),
              n('sd', 'async-request-reply', 'Async Request Reply'),
            ],
          },
        ],
      },
      {
        key: 'sd-reliability',
        title: 'Reliability Patterns',
        columns: [
          {
            title: 'Availability',
            nodes: [
              n('sd', 'rel-deploy-stamps', 'Deployment Stamps'),
              n('sd', 'rel-geodes', 'Geodes'),
              n('sd', 'rel-throttling', 'Throttling'),
              n('sd', 'rel-health-ep', 'Health Endpoint Monitoring'),
              n('sd', 'rel-queue-level', 'Queue-Based Load Leveling'),
            ],
          },
          {
            title: 'High Availability & Security',
            nodes: [
              n('sd', 'ha-deploy-stamps', 'Deployment Stamps'),
              n('sd', 'ha-geodes', 'Geodes'),
              n('sd', 'ha-bulkhead', 'Bulkhead'),
              n('sd', 'ha-health-ep', 'Health Endpoint Monitoring'),
              n('sd', 'ha-circuit-breaker', 'Circuit Breaker'),
              n('sd', 'sec-federated-id', 'Federated Identity', { subGroup: 'Security' }),
              n('sd', 'sec-gatekeeper', 'Gatekeeper', { subGroup: 'Security' }),
              n('sd', 'sec-valet-key', 'Valet Key', { subGroup: 'Security' }),
            ],
          },
          {
            title: 'Resiliency',
            nodes: [
              n('sd', 'res-bulkhead', 'Bulkhead'),
              n('sd', 'res-circuit-breaker', 'Circuit Breaker'),
              n('sd', 'res-compensating-tx', 'Compensating Transaction'),
              n('sd', 'res-health-ep', 'Health Endpoint Monitoring'),
              n('sd', 'res-leader-election', 'Leader Election'),
              n('sd', 'res-queue-level', 'Queue-Based Load Leveling'),
              n('sd', 'res-retry', 'Retry'),
              n('sd', 'res-scheduler-sup', 'Scheduler Agent Supervisor'),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ai-engineer',
    title: 'AI Engineer',
    shortTitle: 'AI Engineer',
    description:
      'Pre-trained models, LLM APIs, AI safety, open-source models, embeddings, vector DBs, RAG, agents, and multimodal AI.',
    pdfPath: '/assets/aistudio/ai-engineer_5fd98ba2.pdf',
    related: ['backend', 'system-design'],
    sections: [
      {
        key: 'ai-intro',
        title: 'Introduction',
        right: [
          n('ai', 'impact-product', 'Impact on Product Development'),
          n('ai', 'roles-resp', 'Roles and Responsibilities'),
          n('ai', 'what-is-ai-eng', 'What is an AI Engineer?'),
          n('ai', 'ai-vs-ml', 'AI Engineer vs ML Engineer'),
          n('ai', 'ai-vs-agi', 'AI vs AGI', { subGroup: 'Common Terminology' }),
          n('ai', 'llms', 'LLMs', { subGroup: 'Common Terminology' }),
          n('ai', 'inference', 'Inference', { subGroup: 'Common Terminology' }),
          n('ai', 'training', 'Training', { subGroup: 'Common Terminology' }),
          n('ai', 'embeddings-term', 'Embeddings', { subGroup: 'Common Terminology' }),
          n('ai', 'vector-db-term', 'Vector Databases', { subGroup: 'Common Terminology' }),
          n('ai', 'agents-term', 'AI Agents', { subGroup: 'Common Terminology' }),
          n('ai', 'rag-term', 'RAG', { subGroup: 'Common Terminology' }),
          n('ai', 'prompt-eng-term', 'Prompt Engineering', { subGroup: 'Common Terminology' }),
        ],
      },
      {
        key: 'ai-pretrained',
        title: 'Pre-trained Models',
        left: [
          n('ai', 'benefits-pretrained', 'Benefits of Pre-trained Models'),
          n('ai', 'limits-pretrained', 'Limitations and Considerations'),
          n('ai', 'openai-models', 'OpenAI Models', { subGroup: 'Model Landscape' }),
          n('ai', 'context-length', 'Capabilities / Context Length', { subGroup: 'Model Landscape' }),
          n('ai', 'cutoff-knowledge', 'Cut-off Dates / Knowledge', { subGroup: 'Model Landscape' }),
          n('ai', 'claude', "Anthropic's Claude", { subGroup: 'Popular AI Models' }),
          n('ai', 'gemini', "Google's Gemini", { subGroup: 'Popular AI Models' }),
          n('ai', 'azure-ai', 'Azure AI', { subGroup: 'Popular AI Models' }),
          n('ai', 'aws-sagemaker', 'AWS Sagemaker', { subGroup: 'Popular AI Models' }),
          n('ai', 'hf-models', 'Hugging Face Models', { subGroup: 'Popular AI Models' }),
          n('ai', 'mistral', 'Mistral AI', { subGroup: 'Popular AI Models' }),
          n('ai', 'cohere', 'Cohere', { subGroup: 'Popular AI Models' }),
          n('ai', 'replicate', 'Replicate', { subGroup: 'Popular AI Models' }),
        ],
      },
      {
        key: 'ai-openai-api',
        title: 'OpenAI API',
        right: [
          n('ai', 'chat-completions', 'Chat Completions API'),
          n('ai', 'writing-prompts', 'Writing Prompts'),
          n('ai', 'max-tokens', 'Maximum Tokens', { subGroup: 'Managing Tokens' }),
          n('ai', 'token-counting', 'Token Counting', { subGroup: 'Managing Tokens' }),
          n('ai', 'pricing-tokens', 'Pricing Considerations', { subGroup: 'Managing Tokens' }),
          n('ai', 'playground', 'OpenAI Playground'),
          n('ai', 'fine-tuning', 'Fine-tuning'),
        ],
      },
      {
        key: 'ai-safety',
        title: 'AI Safety and Ethics',
        left: [
          n('ai', 'prompt-injection', 'Prompt Injection Attacks', { subGroup: 'Safety Issues' }),
          n('ai', 'security-privacy', 'Security and Privacy Concerns', { subGroup: 'Safety Issues' }),
          n('ai', 'bias-fairness', 'Bias and Fairness', { subGroup: 'Safety Issues' }),
          n('ai', 'moderation-api', 'OpenAI Moderation API', { subGroup: 'Safety Best Practices' }),
          n('ai', 'end-user-ids', 'Adding end-user IDs in prompts', { subGroup: 'Safety Best Practices' }),
          n('ai', 'adversarial-testing', 'Conducting adversarial testing', { subGroup: 'Safety Best Practices' }),
          n('ai', 'robust-prompting', 'Robust prompt engineering', { subGroup: 'Safety Best Practices' }),
          n('ai', 'know-customers', 'Know your customers / usecases', { subGroup: 'Safety Best Practices' }),
          n('ai', 'constraining-io', 'Constraining outputs and inputs', { subGroup: 'Safety Best Practices' }),
        ],
      },
      {
        key: 'ai-opensource',
        title: 'OpenSource AI',
        right: [
          n('ai', 'open-vs-closed', 'Open vs Closed Source Models'),
          n('ai', 'popular-oss-models', 'Popular Open Source Models'),
          n('ai', 'hf-tasks', 'Hugging Face Tasks', { subGroup: 'Hugging Face' }),
          n('ai', 'hf-hub', 'Hugging Face Hub', { subGroup: 'Hugging Face' }),
          n('ai', 'hf-inference-sdk', 'Inference SDK', { subGroup: 'Hugging Face' }),
          n('ai', 'transformers-js', 'Transformers.js', { subGroup: 'Hugging Face' }),
          n('ai', 'ollama-models', 'Ollama Models', { subGroup: 'Ollama' }),
          n('ai', 'ollama-sdk', 'Ollama SDK', { subGroup: 'Ollama' }),
        ],
      },
      {
        key: 'ai-embeddings-vector',
        title: 'Embeddings & Vector Databases',
        left: [
          n('ai', 'openai-embed-models', 'OpenAI Embedding Models', { subGroup: 'OpenAI Embeddings API' }),
          n('ai', 'embed-pricing', 'Pricing Considerations', { subGroup: 'OpenAI Embeddings API' }),
          n('ai', 'sentence-transformers', 'Sentence Transformers', { subGroup: 'Open-Source Embeddings' }),
          n('ai', 'hf-embed-models', 'Models on Hugging Face', { subGroup: 'Open-Source Embeddings' }),
          n('ai', 'vdb-purpose', 'Purpose and Functionality', { subGroup: 'Vector Databases' }),
          n('ai', 'chroma', 'Chroma', { subGroup: 'Popular Vector DBs' }),
          n('ai', 'pinecone', 'Pinecone', { subGroup: 'Popular Vector DBs' }),
          n('ai', 'weaviate', 'Weaviate', { subGroup: 'Popular Vector DBs' }),
          n('ai', 'faiss', 'FAISS', { subGroup: 'Popular Vector DBs' }),
          n('ai', 'lancedb', 'LanceDB', { subGroup: 'Popular Vector DBs' }),
          n('ai', 'qdrant', 'Qdrant', { subGroup: 'Popular Vector DBs' }),
          n('ai', 'supabase-vdb', 'Supabase', { subGroup: 'Popular Vector DBs' }),
          n('ai', 'mongodb-atlas-vdb', 'MongoDB Atlas', { subGroup: 'Popular Vector DBs' }),
          n('ai', 'indexing-embeddings', 'Indexing Embeddings', { subGroup: 'Implementing Vector Search' }),
          n('ai', 'similarity-search', 'Performing Similarity Search', { subGroup: 'Implementing Vector Search' }),
        ],
        right: [
          n('ai', 'what-are-embeddings', 'What are Embeddings?'),
          n('ai', 'semantic-search', 'Semantic Search', { subGroup: 'Use Cases' }),
          n('ai', 'data-classification', 'Data Classification', { subGroup: 'Use Cases' }),
          n('ai', 'rec-systems', 'Recommendation Systems', { subGroup: 'Use Cases' }),
          n('ai', 'anomaly-detection', 'Anomaly Detection', { subGroup: 'Use Cases' }),
        ],
      },
      {
        key: 'ai-rag',
        title: 'RAG & Implementation',
        right: [
          n('ai', 'rag-usecases', 'RAG Usecases'),
          n('ai', 'rag-vs-ft', 'RAG vs Fine-tuning'),
          n('ai', 'chunking', 'Chunking', { subGroup: 'Implementing RAG' }),
          n('ai', 'rag-embedding', 'Embedding', { subGroup: 'Implementing RAG' }),
          n('ai', 'rag-vectordb', 'Vector Database', { subGroup: 'Implementing RAG' }),
          n('ai', 'retrieval-process', 'Retrieval Process', { subGroup: 'Implementing RAG' }),
          n('ai', 'rag-generation', 'Generation', { subGroup: 'Implementing RAG' }),
          n('ai', 'rag-sdks', 'Using SDKs Directly', { subGroup: 'Ways of Implementing RAG' }),
          n('ai', 'langchain', 'LangChain', { subGroup: 'Ways of Implementing RAG' }),
          n('ai', 'llamaindex', 'LlamaIndex', { subGroup: 'Ways of Implementing RAG' }),
        ],
      },
      {
        key: 'ai-agents',
        title: 'AI Agents',
        left: [
          n('ai', 'agents-usecases', 'Agents Usecases'),
          n('ai', 'agents-prompt-eng', 'Prompt Engineering'),
          n('ai', 'react-prompting', 'ReAct Prompting'),
        ],
        right: [
          n('ai', 'agents-manual', 'Manual Implementation', { subGroup: 'Building AI Agents' }),
          n('ai', 'openai-functions', 'OpenAI Functions / Tools', { subGroup: 'Building AI Agents' }),
          n('ai', 'openai-assistant-api', 'OpenAI Assistant API', { subGroup: 'Building AI Agents' }),
        ],
      },
      {
        key: 'ai-multimodal',
        title: 'Multimodal AI',
        left: [
          n('ai', 'image-understanding', 'Image Understanding', { subGroup: 'Multimodal Tasks' }),
          n('ai', 'image-generation', 'Image Generation', { subGroup: 'Multimodal Tasks' }),
          n('ai', 'video-understanding', 'Video Understanding', { subGroup: 'Multimodal Tasks' }),
          n('ai', 'audio-processing', 'Audio Processing', { subGroup: 'Multimodal Tasks' }),
          n('ai', 'tts', 'Text-to-Speech', { subGroup: 'Multimodal Tasks' }),
          n('ai', 'stt', 'Speech-to-Text', { subGroup: 'Multimodal Tasks' }),
        ],
        right: [
          n('ai', 'vision-api', 'OpenAI Vision API', { subGroup: 'Implementing Multimodal AI' }),
          n('ai', 'dalle-api', 'DALL-E API', { subGroup: 'Implementing Multimodal AI' }),
          n('ai', 'whisper-api', 'Whisper API', { subGroup: 'Implementing Multimodal AI' }),
          n('ai', 'mm-hf-models', 'Hugging Face Models', { subGroup: 'Implementing Multimodal AI' }),
          n('ai', 'mm-langchain', 'LangChain for Multimodal Apps', { subGroup: 'Implementing Multimodal AI' }),
          n('ai', 'mm-llamaindex', 'LlamaIndex for Multimodal Apps', { subGroup: 'Implementing Multimodal AI' }),
        ],
      },
      {
        key: 'ai-dev-tools',
        title: 'Development Tools',
        left: [
          n('ai', 'ai-code-editors', 'AI Code Editors'),
          n('ai', 'code-completion', 'Code Completion Tools'),
        ],
      },
    ],
  },
  {
    id: 'software-design-architecture',
    title: 'Software Design & Architecture',
    shortTitle: 'Software Design',
    description:
      'Clean code, programming paradigms, OOP, SOLID & design principles, GoF/PoSA patterns, architectural styles, and enterprise patterns.',
    pdfPath: '/assets/aistudio/software-design-architecture_813fa49c.pdf',
    related: ['backend', 'system-design'],
    sections: [
      {
        key: 'sda-clean-code',
        title: 'Clean Code Principles',
        right: [
          n('sda', 'be-consistent', 'Be consistent'),
          n('sda', 'meaningful-names', 'Meaningful names over comments'),
          n('sda', 'indentation-style', 'Indentation and Code Style'),
          n('sda', 'small-methods', 'Keep methods / classes / files small'),
          n('sda', 'pure-functions', 'Pure functions'),
          n('sda', 'cyclomatic-complexity', 'Minimize cyclomatic complexity'),
          n('sda', 'avoid-nulls-bools', 'Avoid passing nulls, booleans'),
          n('sda', 'framework-distant', 'Keep framework code distant'),
          n('sda', 'correct-constructs', 'Use correct constructs'),
          n('sda', 'fast-tests', 'Tests should be fast and independent'),
          n('sda', 'organize-by-actor', 'Organize code by actor it belongs to'),
          n('sda', 'cqs', 'Command query separation'),
          n('sda', 'kiss-refactor', 'Keep it simple and refactor often'),
        ],
      },
      {
        key: 'sda-paradigms',
        title: 'Programming Paradigms',
        left: [
          n('sda', 'structured', 'Structured Programming'),
          n('sda', 'functional', 'Functional Programming'),
          n('sda', 'oop-paradigm', 'Object Oriented Programming'),
        ],
      },
      {
        key: 'sda-oop',
        title: 'Object Oriented Programming',
        left: [
          n('sda', 'inheritance', 'Inheritance', { subGroup: 'Primary Principles' }),
          n('sda', 'polymorphism', 'Polymorphism', { subGroup: 'Primary Principles' }),
          n('sda', 'abstraction', 'Abstraction', { subGroup: 'Primary Principles' }),
          n('sda', 'encapsulation', 'Encapsulation', { subGroup: 'Primary Principles' }),
          n('sda', 'abstract-classes', 'Abstract Classes', { subGroup: 'Paradigm Features' }),
          n('sda', 'concrete-classes', 'Concrete Classes', { subGroup: 'Paradigm Features' }),
          n('sda', 'scope-visibility', 'Scope / Visibility', { subGroup: 'Paradigm Features' }),
          n('sda', 'interfaces', 'Interfaces', { subGroup: 'Paradigm Features' }),
        ],
      },
      {
        key: 'sda-design-principles',
        title: 'Design Principles',
        left: [
          n('sda', 'solid', 'SOLID'),
          n('sda', 'dry', 'DRY'),
          n('sda', 'yagni', 'YAGNI'),
          n('sda', 'composition-over-inheritance', 'Composition over Inheritance'),
          n('sda', 'encapsulate-what-varies', 'Encapsulate what varies'),
          n('sda', 'program-abstractions', 'Program against abstractions'),
        ],
        right: [
          n('sda', 'law-of-demeter', 'Law of Demeter'),
          n('sda', 'tell-dont-ask', "Tell, don't ask"),
          n('sda', 'hollywood', 'Hollywood Principle'),
        ],
      },
      {
        key: 'sda-design-patterns',
        title: 'Design Patterns',
        right: [
          n('sda', 'gof', 'GoF Design Patterns'),
          n('sda', 'posa', 'PoSA Patterns'),
        ],
      },
      {
        key: 'sda-mdd',
        title: 'Model-Driven Design',
        left: [
          n('sda', 'mdd-domain-models', 'Domain Models'),
          n('sda', 'anemic-models', 'Anemic Models'),
          n('sda', 'domain-language', 'Domain Language'),
          n('sda', 'class-variants', 'Class Variants'),
          n('sda', 'layered-arch', 'Layered Architectures'),
        ],
      },
      {
        key: 'sda-arch-styles',
        title: 'Architectural Styles',
        left: [
          n('sda', 'component-based', 'Component-Based'),
          n('sda', 'monolithic', 'Monolithic'),
          n('sda', 'layered', 'Layered'),
          n('sda', 'structural', 'Structural'),
        ],
        right: [
          n('sda', 'event-driven', 'Event-Driven'),
          n('sda', 'client-server', 'Client-Server'),
          n('sda', 'pub-sub-style', 'Publish-Subscribe'),
          n('sda', 'peer-to-peer', 'Peer-to-Peer'),
          n('sda', 'messaging-style', 'Messaging'),
          n('sda', 'distributed', 'Distributed'),
        ],
      },
      {
        key: 'sda-arch-principles',
        title: 'Architectural Principles',
        right: [
          n('sda', 'component-principles', 'Component Principles'),
          n('sda', 'policy-vs-detail', 'Policy vs Detail'),
          n('sda', 'coupling-cohesion', 'Coupling and Cohesion'),
          n('sda', 'boundaries', 'Boundaries'),
        ],
      },
      {
        key: 'sda-arch-patterns',
        title: 'Architectural Patterns',
        left: [
          n('sda', 'ddd', 'Domain-Driven Design'),
          n('sda', 'mvc', 'Model-View Controller'),
          n('sda', 'microservices', 'Microservices'),
          n('sda', 'blackboard', 'Blackboard Pattern'),
          n('sda', 'microkernel', 'Microkernel'),
          n('sda', 'serverless', 'Serverless Architecture'),
          n('sda', 'message-queues', 'Message Queues / Streams'),
          n('sda', 'event-sourcing', 'Event Sourcing'),
          n('sda', 'soa', 'SOA'),
          n('sda', 'cqrs', 'CQRS'),
        ],
      },
      {
        key: 'sda-enterprise',
        title: 'Enterprise Patterns',
        right: [
          n('sda', 'dtos', 'DTOs'),
          n('sda', 'identity-maps', 'Identity Maps'),
          n('sda', 'usecases', 'Usecases'),
          n('sda', 'repositories', 'Repositories'),
          n('sda', 'mappers', 'Mappers'),
          n('sda', 'transaction-script', 'Transaction Script'),
          n('sda', 'commands-queries', 'Commands / Queries'),
          n('sda', 'value-objects', 'Value Objects'),
          n('sda', 'ent-domain-models', 'Domain Models'),
          n('sda', 'entities', 'Entities'),
          n('sda', 'orms', 'ORMs'),
        ],
      },
    ],
  },
  {
    id: 'backend',
    title: 'Backend',
    shortTitle: 'Backend',
    description:
      'Internet fundamentals, languages, Git, databases, APIs, auth, caching, web security, testing, scaling, containers, brokers, and observability.',
    pdfPath: '/assets/aistudio/backend_a1b8aaba.pdf',
    related: ['system-design', 'software-design-architecture'],
    sections: [
      {
        key: 'be-internet',
        title: 'Internet',
        right: [
          n('be', 'how-internet-works', 'How does the internet work?', { rec: 'recommended' }),
          n('be', 'what-is-http', 'What is HTTP?', { rec: 'recommended' }),
          n('be', 'what-is-domain', 'What is Domain Name?', { rec: 'recommended' }),
          n('be', 'what-is-hosting', 'What is hosting?', { rec: 'recommended' }),
          n('be', 'dns-how', 'DNS and how it works?', { rec: 'recommended' }),
          n('be', 'browsers-how', 'Browsers and how they work?', { rec: 'recommended' }),
        ],
      },
      {
        key: 'be-language',
        title: 'Pick a Language',
        left: [
          n('be', 'js', 'JavaScript', { rec: 'alternative' }),
          n('be', 'go', 'Go', { rec: 'recommended' }),
          n('be', 'python', 'Python', { rec: 'alternative' }),
          n('be', 'ruby', 'Ruby', { rec: 'optional' }),
          n('be', 'java', 'Java', { rec: 'alternative' }),
          n('be', 'csharp', 'C#', { rec: 'optional' }),
          n('be', 'php', 'PHP', { rec: 'optional' }),
          n('be', 'rust', 'Rust', { rec: 'alternative' }),
        ],
      },
      {
        key: 'be-vcs',
        title: 'Version Control Systems',
        left: [
          n('be', 'github', 'GitHub', { subGroup: 'Repo Hosting Services', rec: 'recommended' }),
          n('be', 'gitlab', 'GitLab', { subGroup: 'Repo Hosting Services', rec: 'alternative' }),
          n('be', 'bitbucket', 'Bitbucket', { subGroup: 'Repo Hosting Services', rec: 'optional' }),
        ],
        right: [n('be', 'git', 'Git', { rec: 'recommended' })],
      },
      {
        key: 'be-rdbms',
        title: 'Relational Databases',
        right: [
          n('be', 'postgresql', 'PostgreSQL', { rec: 'recommended' }),
          n('be', 'mysql', 'MySQL', { rec: 'alternative' }),
          n('be', 'mariadb', 'MariaDB', { rec: 'alternative' }),
          n('be', 'mssql', 'MS SQL', { rec: 'optional' }),
          n('be', 'oracle', 'Oracle', { rec: 'optional' }),
          n('be', 'sqlite', 'SQLite', { rec: 'alternative' }),
        ],
      },
      {
        key: 'be-apis',
        title: 'Learn about APIs',
        right: [
          n('be', 'hateoas', 'HATEOAS', { rec: 'optional' }),
          n('be', 'openapi', 'OpenAPI Specs', { rec: 'recommended' }),
          n('be', 'rest', 'REST', { rec: 'recommended' }),
          n('be', 'json-apis', 'JSON APIs', { rec: 'recommended' }),
          n('be', 'soap', 'SOAP', { rec: 'optional' }),
          n('be', 'grpc', 'gRPC', { rec: 'recommended' }),
          n('be', 'graphql', 'GraphQL', { rec: 'recommended' }),
          n('be', 'jwt', 'JWT', { subGroup: 'Authentication', rec: 'recommended' }),
          n('be', 'oauth', 'OAuth', { subGroup: 'Authentication', rec: 'recommended' }),
          n('be', 'basic-auth', 'Basic Authentication', { subGroup: 'Authentication', rec: 'alternative' }),
          n('be', 'token-auth', 'Token Authentication', { subGroup: 'Authentication', rec: 'recommended' }),
          n('be', 'cookie-auth', 'Cookie Based Auth', { subGroup: 'Authentication', rec: 'recommended' }),
          n('be', 'openid', 'OpenID', { subGroup: 'Authentication', rec: 'recommended' }),
          n('be', 'saml', 'SAML', { subGroup: 'Authentication', rec: 'optional' }),
        ],
      },
      {
        key: 'be-caching',
        title: 'Caching',
        left: [
          n('be', 'redis', 'Redis', { rec: 'recommended' }),
          n('be', 'memcached', 'Memcached', { rec: 'alternative' }),
          n('be', 'server-side-cache', 'Server Side', { rec: 'recommended' }),
          n('be', 'cdn-cache', 'CDN', { rec: 'recommended' }),
          n('be', 'client-side-cache', 'Client Side', { rec: 'recommended' }),
        ],
      },
      {
        key: 'be-security',
        title: 'Web Security',
        left: [
          n('be', 'md5', 'MD5', { subGroup: 'Hashing Algorithms', rec: 'optional' }),
          n('be', 'sha', 'SHA', { subGroup: 'Hashing Algorithms', rec: 'recommended' }),
          n('be', 'scrypt', 'scrypt', { subGroup: 'Hashing Algorithms', rec: 'recommended' }),
          n('be', 'bcrypt', 'bcrypt', { subGroup: 'Hashing Algorithms', rec: 'recommended' }),
          n('be', 'https', 'HTTPS', { subGroup: 'API Security Best Practices', rec: 'recommended' }),
          n('be', 'owasp', 'OWASP Risks', { subGroup: 'API Security Best Practices', rec: 'recommended' }),
          n('be', 'cors', 'CORS', { subGroup: 'API Security Best Practices', rec: 'recommended' }),
          n('be', 'ssl-tls', 'SSL/TLS', { subGroup: 'API Security Best Practices', rec: 'recommended' }),
          n('be', 'csp', 'CSP', { subGroup: 'API Security Best Practices', rec: 'recommended' }),
          n('be', 'server-security', 'Server Security', { subGroup: 'API Security Best Practices', rec: 'recommended' }),
        ],
      },
      {
        key: 'be-testing-cicd',
        title: 'Testing & CI / CD',
        right: [
          n('be', 'integration-testing', 'Integration Testing', { rec: 'recommended' }),
          n('be', 'unit-testing', 'Unit Testing', { rec: 'recommended' }),
          n('be', 'functional-testing', 'Functional Testing', { rec: 'recommended' }),
          n('be', 'cicd', 'CI / CD Pipelines', { rec: 'recommended' }),
        ],
      },
      {
        key: 'be-more-db',
        title: 'More about Databases',
        left: [
          n('be', 'db-indexes', 'Database Indexes', { subGroup: 'Scaling Databases', rec: 'recommended' }),
          n('be', 'data-replication', 'Data Replication', { subGroup: 'Scaling Databases', rec: 'optional' }),
          n('be', 'sharding-strategies', 'Sharding Strategies', { subGroup: 'Scaling Databases', rec: 'optional' }),
          n('be', 'cap-theorem', 'CAP Theorem', { subGroup: 'Scaling Databases', rec: 'optional' }),
        ],
        right: [
          n('be', 'orms', 'ORMs', { rec: 'recommended' }),
          n('be', 'acid', 'ACID', { rec: 'recommended' }),
          n('be', 'transactions', 'Transactions', { rec: 'recommended' }),
          n('be', 'n-plus-1', 'N+1 Problem', { rec: 'recommended' }),
          n('be', 'normalization', 'Normalization', { rec: 'recommended' }),
          n('be', 'failure-modes', 'Failure Modes', { rec: 'recommended' }),
          n('be', 'profiling-perf', 'Profiling Performance', { rec: 'recommended' }),
          n('be', 'migrations', 'Migrations', { rec: 'recommended' }),
        ],
      },
      {
        key: 'be-design-arch',
        title: 'Design & Architectural Patterns',
        left: [
          n('be', 'gof-patterns', 'GoF Design Patterns', { subGroup: 'Design Principles', rec: 'optional' }),
          n('be', 'ddd', 'Domain Driven Design', { subGroup: 'Design Principles', rec: 'optional' }),
          n('be', 'tdd', 'Test Driven Development', { subGroup: 'Design Principles', rec: 'optional' }),
          n('be', 'cqrs', 'CQRS', { subGroup: 'Design Principles', rec: 'optional' }),
          n('be', 'event-sourcing', 'Event Sourcing', { subGroup: 'Design Principles', rec: 'optional' }),
        ],
        right: [
          n('be', 'monolithic-apps', 'Monolithic Apps', { subGroup: 'Architectural Patterns', rec: 'recommended' }),
          n('be', 'microservices', 'Microservices', { subGroup: 'Architectural Patterns', rec: 'recommended' }),
          n('be', 'soa', 'SOA', { subGroup: 'Architectural Patterns', rec: 'optional' }),
          n('be', 'serverless', 'Serverless', { subGroup: 'Architectural Patterns', rec: 'recommended' }),
          n('be', 'service-mesh', 'Service Mesh', { subGroup: 'Architectural Patterns', rec: 'recommended' }),
          n('be', 'twelve-factor', 'Twelve Factor Apps', { subGroup: 'Architectural Patterns', rec: 'recommended' }),
        ],
      },
      {
        key: 'be-containers',
        title: 'Containerization vs Virtualization',
        left: [
          n('be', 'docker', 'Docker', { rec: 'recommended' }),
          n('be', 'lxc', 'LXC', { rec: 'optional' }),
          n('be', 'kubernetes', 'Kubernetes', { rec: 'recommended' }),
        ],
      },
      {
        key: 'be-infra',
        title: 'Web Servers, Search & Message Brokers',
        columns: [
          {
            title: 'Web Servers',
            nodes: [
              n('be', 'nginx', 'Nginx', { rec: 'recommended' }),
              n('be', 'apache', 'Apache', { rec: 'alternative' }),
              n('be', 'caddy', 'Caddy', { rec: 'alternative' }),
              n('be', 'ms-iis', 'MS IIS', { rec: 'optional' }),
            ],
          },
          {
            title: 'Search Engines',
            nodes: [
              n('be', 'elasticsearch', 'Elasticsearch', { rec: 'recommended' }),
              n('be', 'solr', 'Solr', { rec: 'alternative' }),
            ],
          },
          {
            title: 'Message Brokers',
            nodes: [
              n('be', 'rabbitmq', 'RabbitMQ', { rec: 'recommended' }),
              n('be', 'kafka', 'Kafka', { rec: 'recommended' }),
            ],
          },
        ],
      },
      {
        key: 'be-realtime',
        title: 'Real-Time Data',
        right: [
          n('be', 'sse', 'Server Sent Events', { rec: 'recommended' }),
          n('be', 'websockets', 'WebSockets', { rec: 'recommended' }),
          n('be', 'long-polling', 'Long Polling', { rec: 'recommended' }),
          n('be', 'short-polling', 'Short Polling', { rec: 'recommended' }),
        ],
      },
      {
        key: 'be-nosql',
        title: 'NoSQL Databases',
        columns: [
          {
            title: 'Document & Realtime',
            nodes: [
              n('be', 'mongodb', 'MongoDB', { rec: 'alternative' }),
              n('be', 'couchdb', 'CouchDB', { rec: 'alternative' }),
              n('be', 'firebase', 'Firebase', { rec: 'alternative' }),
              n('be', 'rethinkdb', 'RethinkDB', { rec: 'alternative' }),
            ],
          },
          {
            title: 'Key-Value & Column',
            nodes: [
              n('be', 'redis-nosql', 'Redis', { rec: 'recommended' }),
              n('be', 'dynamodb', 'DynamoDB', { rec: 'alternative' }),
              n('be', 'cassandra', 'Cassandra', { rec: 'alternative' }),
              n('be', 'hbase', 'HBase', { rec: 'alternative' }),
            ],
          },
          {
            title: 'Time Series & Graph',
            nodes: [
              n('be', 'influxdb', 'Influx DB', { rec: 'alternative' }),
              n('be', 'timescale', 'TimeScale', { rec: 'alternative' }),
              n('be', 'neo4j', 'Neo4j', { rec: 'recommended' }),
              n('be', 'neptune', 'AWS Neptune', { rec: 'alternative' }),
            ],
          },
        ],
      },
      {
        key: 'be-scale',
        title: 'Building For Scale',
        left: [
          n('be', 'instrumentation', 'Instrumentation', { subGroup: 'Observability', rec: 'recommended' }),
          n('be', 'monitoring', 'Monitoring', { subGroup: 'Observability', rec: 'recommended' }),
          n('be', 'telemetry', 'Telemetry', { subGroup: 'Observability', rec: 'recommended' }),
          n('be', 'basic-infra', 'Basic Infrastructure Knowledge', { rec: 'optional' }),
        ],
        right: [
          n('be', 'graceful-degradation', 'Graceful Degradation', { subGroup: 'Mitigation Strategies', rec: 'recommended' }),
          n('be', 'throttling', 'Throttling', { subGroup: 'Mitigation Strategies', rec: 'recommended' }),
          n('be', 'backpressure', 'Backpressure', { subGroup: 'Mitigation Strategies', rec: 'recommended' }),
          n('be', 'loadshifting', 'Loadshifting', { subGroup: 'Mitigation Strategies', rec: 'recommended' }),
          n('be', 'circuit-breaker', 'Circuit Breaker', { subGroup: 'Mitigation Strategies', rec: 'recommended' }),
          n('be', 'migration-strategies', 'Migration Strategies', { rec: 'recommended' }),
          n('be', 'types-of-scaling', 'Types of Scaling', { rec: 'recommended' }),
        ],
      },
    ],
  },
];

export function getRoadmapBlueprint(id: RoadmapId): RoadmapBlueprint {
  return ROADMAP_BLUEPRINTS.find((bp) => bp.id === id) ?? ROADMAP_BLUEPRINTS[0]!;
}

export function getBlueprintNodeCount(bp: RoadmapBlueprint): number {
  let count = 0;
  for (const sec of bp.sections) {
    count += sec.left?.length ?? 0;
    count += sec.right?.length ?? 0;
    if (sec.columns) {
      for (const col of sec.columns) {
        count += col.nodes.length;
      }
    }
  }
  return count;
}

export function getAllBlueprintNodeKeys(bp: RoadmapBlueprint): string[] {
  const keys: string[] = [];
  for (const sec of bp.sections) {
    sec.left?.forEach((node) => keys.push(node.key));
    sec.right?.forEach((node) => keys.push(node.key));
    sec.columns?.forEach((col) => col.nodes.forEach((node) => keys.push(node.key)));
  }
  return keys;
}
