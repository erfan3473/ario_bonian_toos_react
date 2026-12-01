import React from 'react';
import AgentChat from '../components/AgentChat/AgentChat';

const AiAgentScreen = () => {
  return (
    <div className="w-full h-full flex-1 min-h-0 flex flex-col overflow-hidden">
      <AgentChat />
    </div>
  );
};

export default AiAgentScreen;