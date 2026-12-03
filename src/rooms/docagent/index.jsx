// Single entry point imported by the corridor.
export { default } from './DocAgentRoom.jsx';

// Agent clients, for the corridor or the test bench:
//   <DocAgentRoom agentClient={createHttpClient('/api/docagent')} />
export { createMockClient, createHttpClient, AgentClientError } from './agents/agentClient.js';
