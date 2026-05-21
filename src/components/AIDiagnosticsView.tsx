import React, { useState } from 'react';
import { 
  Sparkles, 
  Send, 
  Cpu, 
  CheckCircle, 
  AlertTriangle,
  FileCode,
  ShieldAlert,
  Terminal,
  RefreshCw,
  Clock
} from 'lucide-react';
import { TerminalLog } from '../types';

interface AIDiagnosticsViewProps {
  logs: TerminalLog[];
  setLogs: React.Dispatch<React.SetStateAction<TerminalLog[]>>;
  isVoltageConflictResolved: boolean;
  selectedProtocol: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}

export default function AIDiagnosticsView({
  logs,
  setLogs,
  isVoltageConflictResolved,
  selectedProtocol
}: AIDiagnosticsViewProps) {
  // Checklist payload builder
  const [audits, setAudits] = useState({
    voltageSupply: true,
    groundOffset: true,
    signalCrosstalk: !isVoltageConflictResolved,
    clockDrift: false,
    loraPacketCRC: true,
  });

  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'ai',
      text: `*** AEROLAB CORE ONLINE ***
Diagnostic AI Avionics coprocessor standing by. I am loaded with deep avionics schematics regarding STM32F4 Core architectures, I2C pullup matching specs, and RF interference patterns.

Select payload items on the Left Audit Checklist to construct a diagnostic system state, or ask specific technical questions below. Try sending:
- "Explain SPI timing crosstalk risks"
- "Analyze MPU6050 accelerometer calibrations"`,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false })
    }
  ]);

  const [isGenerating, setIsGenerating] = useState(false);

  // Suggested chips
  const suggestions = [
    "SDA Pullup resistor match",
    "STM32 84MHz stability bounds",
    "MPU6050 alignment drift"
  ];

  // Custom text formatter to parse simple markdown formatting inside responses safely
  // (Translates **bold** statements, *** titles, and newlines to clean JSX structures)
  const formatAiMessage = (text: string) => {
    return text.split('\n').map((line, idx) => {
      // Check for code headers or delimiters
      if (line.startsWith('***') && line.endsWith('***')) {
        return (
          <h4 key={idx} className="font-mono text-xs font-bold text-[#00F2FF] uppercase mt-4 mb-2 tracking-wider flex items-center gap-1.5 border-b border-[#00F2FF]/10 pb-1">
            <Sparkles className="w-3.5 h-3.5 text-[#00F2FF]" />
            {line.replaceAll('***', '')}
          </h4>
        );
      }
      if (line.startsWith('##')) {
        return (
          <h5 key={idx} className="font-sans text-xs font-bold text-[#00FF41] uppercase mt-3 mb-1.5 select-text">
            {line.replaceAll('##', '')}
          </h5>
        );
      }
      if (line.startsWith('-') || line.startsWith('* ')) {
        const payloadText = line.replace(/^[-*]\s+/, "");
        return (
          <div key={idx} className="flex items-start gap-2 text-[10.5px] font-mono leading-relaxed mt-1 text-on-surface-variant select-text pl-2">
            <span className="text-[#00F2FF] shrink-0">•</span>
            <span>{formatBoldElements(payloadText)}</span>
          </div>
        );
      }
      return (
        <p key={idx} className="text-[10.5px] font-mono leading-relaxed mt-1.5 select-text break-words">
          {formatBoldElements(line)}
        </p>
      );
    });
  };

  const formatBoldElements = (raw: string) => {
    const parts = raw.split(/\*\*([^*]+)\*\*/g);
    return parts.map((part, i) => {
      // Every odd element is matched inside asterisks
      if (i % 2 === 1) {
        return <strong key={i} className="text-white font-bold">{part}</strong>;
      }
      return part;
    });
  };

  const executeAvionicsQuery = async (queryText: string) => {
    if (!queryText.trim() || isGenerating) return;

    // Send query
    const userMsg: ChatMessage = {
      id: String(Date.now()),
      sender: 'user',
      text: queryText,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false })
    };

    setChatHistory(prev => [...prev, userMsg]);
    setIsGenerating(true);
    setChatInput("");

    // Log action to global terminal
    const qiLog: TerminalLog = {
      id: String(Date.now()),
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      type: 'info',
      message: `AI DIAGNOSTIC ENVELOPE SUBMITTED: [${queryText.slice(0, 30)}...]`
    };
    setLogs(prev => [qiLog, ...prev.slice(0, 15)]);

    try {
      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemState: {
            appSection: "AeroLab Smart Diagnostics Panel",
            activeAuditedChecks: audits,
            isVccConflictSolved: isVoltageConflictResolved,
            primaryConfiguredBusProtocol: selectedProtocol,
          },
          userMessage: queryText
        })
      });

      const data = await response.json();
      if (data.text) {
        const aiMsg: ChatMessage = {
          id: String(Date.now() + 1),
          sender: 'ai',
          text: data.text,
          timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false })
        };
        setChatHistory(prev => [...prev, aiMsg]);
      } else {
        throw new Error(data.error || "Missing diagnostic payload text.");
      }
    } catch (error: any) {
      console.error(error);
      const errReply: ChatMessage = {
        id: String(Date.now() + 1),
        sender: 'ai',
        text: `*** DIAGNOSTIC EXCEPTION ERROR ***
The AI Core was unable to finalize synthesis. Ensure GEMINI_API_KEY is defined in system parameters.

LOCAL PROTOCOL SUMMARY FOR AUDIT PACK:
- Primary Protocol: ${selectedProtocol}
- Voltage Status: ${isVoltageConflictResolved ? "NOMINAL [3.3V matched]" : "CRITICAL [3.3V / 5.0V bus conflict]"}
- Signal Interference Target: ${audits.signalCrosstalk ? "HIGH RISK" : "NOMINAL"}

Please check electrical layouts and verify your AI secrets.`,
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false })
      };
      setChatHistory(prev => [...prev, errReply]);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex-1 flex overflow-hidden relative" style={{ userSelect: 'none' }}>
      
      {/* Left Sidebar: System Audit Checklists */}
      <aside className="w-72 bg-surface-container-low/55 backdrop-blur-md border-r border-outline-variant/20 flex flex-col shrink-0 z-15">
        <div className="p-4 border-b border-outline-variant/15 flex flex-col gap-1">
          <h3 className="font-mono text-sm uppercase text-[#00F2FF] flex items-center gap-2 font-bold select-none">
            <Cpu className="w-4 h-4 text-[#00F2FF]" />
            Circuit Audit Pack
          </h3>
          <p className="text-[10px] text-on-surface-variant/50 uppercase font-mono">Payload parameters selector</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Checkboxes targeting telemetry state */}
          <div className="space-y-1">
            <label className="flex items-center justify-between group cursor-pointer p-2.5 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00F2FF]" />
                <span className="font-mono text-xs uppercase text-on-surface">VCC Core Matching</span>
              </div>
              <input
                type="checkbox"
                checked={audits.voltageSupply}
                onChange={(e) => setAudits({ ...audits, voltageSupply: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>

            <label className="flex items-center justify-between group cursor-pointer p-2.5 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00e639]" />
                <span className="font-mono text-xs uppercase text-on-surface">MPU6050 Ground Ref</span>
              </div>
              <input
                type="checkbox"
                checked={audits.groundOffset}
                onChange={(e) => setAudits({ ...audits, groundOffset: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>

            <label className="flex items-center justify-between group cursor-pointer p-2.5 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-safety-orange" />
                <span className="font-mono text-xs uppercase text-on-surface">I2C Pin Crosstalk</span>
              </div>
              <input
                type="checkbox"
                checked={audits.signalCrosstalk}
                onChange={(e) => setAudits({ ...audits, signalCrosstalk: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>

            <label className="flex items-center justify-between group cursor-pointer p-2.5 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-on-surface-variant/50" />
                <span className="font-mono text-xs uppercase text-on-surface">Timebase Clock Drift</span>
              </div>
              <input
                type="checkbox"
                checked={audits.clockDrift}
                onChange={(e) => setAudits({ ...audits, clockDrift: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>

            <label className="flex items-center justify-between group cursor-pointer p-2.5 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-white/40" />
                <span className="font-mono text-xs uppercase text-on-surface">LoRa CRC Integrity</span>
              </div>
              <input
                type="checkbox"
                checked={audits.loraPacketCRC}
                onChange={(e) => setAudits({ ...audits, loraPacketCRC: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>
          </div>

          {/* Audit telemetry parameters */}
          <div className="pt-4 border-t border-outline-variant/15 space-y-3">
            <span className="text-[10px] font-mono text-on-surface-variant/50 uppercase tracking-widest block">Audit Health Gauge</span>
            
            <div className="glass-panel p-3 border-outline-variant/15 rounded">
              <div className="flex justify-between items-center font-mono text-xs mb-1">
                <span className="text-on-surface-variant">Active Checks Complete</span>
                <span className="text-[#00FF41] font-bold">
                  {Object.values(audits).filter(Boolean).length} / 5
                </span>
              </div>
              
              <div className="h-1.5 bg-void/50 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-yellow-500 to-[#00FF41] rounded-full transition-all duration-300" 
                  style={{ width: `${(Object.values(audits).filter(Boolean).length / 5) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Info label */}
        <div className="p-3 bg-void/30 border-t border-outline-variant/10 text-[9.5px] font-mono text-on-surface-variant leading-relaxed">
          <ShieldAlert className="w-4 h-4 text-[#00F2FF] mb-1.5 shrink-0" />
          Payload status states configured here automatically injection proxies with custom telemetry when requesting audits below.
        </div>
      </aside>

      {/* Center chat arena */}
      <section className="flex-1 flex flex-col bg-[#0A0A0B] relative min-w-0">
        
        {/* Status indicators */}
        <div className="h-11 border-b border-outline-variant/15 flex items-center justify-between px-4 bg-void/60 text-xs font-mono shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-[#00FF41] rounded-full animate-pulse" />
            <span className="text-white">AI Core: ONLINE</span>
          </div>
          <div className="text-[10px] uppercase text-on-surface-variant/40 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Real-time Telemetry Proxy Mode
          </div>
        </div>

        {/* Message Panel list streams */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {chatHistory.map((message) => {
            const isAi = message.sender === 'ai';
            return (
              <div 
                key={message.id}
                className={`flex gap-3 max-w-[85%] ${isAi ? 'mr-auto' : 'ml-auto flex-row-reverse'}`}
              >
                {/* Profile icon */}
                <div className={`w-8 h-8 rounded shrink-0 flex items-center justify-center border font-mono text-xs font-bold leading-none ${
                  isAi 
                    ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-[#00F2FF]/20 shadow-[0_0_8px_rgba(0,242,255,0.08)]' 
                    : 'bg-surface-variant text-on-surface border-outline-variant/20'
                }`}>
                  {isAi ? <Sparkles className="w-4 h-4 text-[#00F2FF]" /> : 'ENG'}
                </div>

                {/* Bubble */}
                <div className={`p-3.5 rounded-lg border leading-relaxed shadow-sm ${
                  isAi 
                    ? 'bg-surface-container-low/40 border-outline-variant/25 text-on-surface' 
                    : 'bg-[#00F2FF]/5 border-[#00F2FF]/20 text-white font-semibold'
                }`}>
                  <div className="flex justify-between items-center pb-1 border-b border-outline-variant/10 mb-2 font-mono text-[8px] text-on-surface-variant/50 select-none">
                    <span>{isAi ? 'AEROLAB COPROCESSOR DIAG' : 'AVIONICS ENGINEER'}</span>
                    <span>{message.timestamp}</span>
                  </div>
                  
                  {isAi ? (
                    <div className="space-y-1.5">{formatAiMessage(message.text)}</div>
                  ) : (
                    <p className="font-mono text-[10.5px] whitespace-pre-line leading-relaxed tracking-wide select-text break-words">
                      {message.text}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {isGenerating && (
            <div className="flex gap-3 max-w-[80%] mr-auto animate-pulse select-none">
              <div className="w-8 h-8 rounded shrink-0 flex items-center justify-center bg-[#00F2FF]/10 text-[#00F2FF] border border-[#00F2FF]/20">
                <RefreshCw className="w-4 h-4 animate-spin text-[#00F2FF]" />
              </div>
              <div className="p-3 bg-surface-container-low/40 rounded-lg border border-outline-variant/25 font-mono text-xs text-on-surface-variant flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#00F2FF] animate-bounce" />
                <span>AI Core compiling avionics matching telemetry matrix...</span>
              </div>
            </div>
          )}
        </div>

        {/* Suggestion Chips and form search footer */}
        <div className="p-4 border-t border-outline-variant/15 bg-void/45 shrink-0 flex flex-col gap-3">
          
          {/* Quick chips suggested inputs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => executeAvionicsQuery(`Verify performance and diagnostics: ${suggestion}`)}
                className="px-3 py-1 bg-surface-container-high/60 hover:bg-[#00F2FF]/10 text-[9.5px] text-on-surface-variant hover:text-[#00F2FF] border border-outline-variant/20 hover:border-[#00F2FF]/30 rounded font-mono uppercase cursor-pointer transition-all whitespace-nowrap"
              >
                {suggestion}
              </button>
            ))}
          </div>

          <form 
            onSubmit={(e) => {
              e.preventDefault();
              executeAvionicsQuery(chatInput);
            }}
            className="flex gap-3 items-center"
          >
            <input 
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask AI Core diagnostics about matching, signals, drift, pressure or flight thermals..."
              className="flex-1 bg-void/50 border border-outline-variant/25 rounded px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#00F2FF] uppercase tracking-wide placeholder-on-surface-variant/40 outline-none"
            />
            <button 
              type="submit"
              disabled={!chatInput.trim() || isGenerating}
              className="h-10 px-4 bg-[#00F2FF] hover:bg-[#00F2FF]/85 text-void disabled:opacity-40 select-none uppercase font-mono font-bold text-xs flex items-center gap-1.5 rounded transition-all cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Analyze
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
