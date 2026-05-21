import React, { useState } from 'react';
import { 
  Zap, 
  Layers, 
  Activity, 
  Rocket, 
  Sparkles,
  CircuitBoard,
  Terminal,
  Cpu
} from 'lucide-react';
import { ActiveTab, TerminalLog } from './types';
import WiringEngine from './components/WiringEngine';
import PCBVisualizer from './components/PCBVisualizer';
import OscilloscopeView from './components/OscilloscopeView';
import MissionControl from './components/MissionControl';
import AIDiagnosticsView from './components/AIDiagnosticsView';

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<ActiveTab>('wiring');

  // Shared hardware states across all screens
  const [isVoltageConflictResolved, setIsVoltageConflictResolved] = useState(false);
  const [selectedProtocol, setSelectedProtocol] = useState('I2C');
  const [isGeneratingDrc, setIsGeneratingDrc] = useState(false);
  const [drcReport, setDrcReport] = useState("");

  const initialLogTime = new Date().toLocaleTimeString('en-GB', { hour12: false });

  // Share global diagnostic log stream (shown inside console / monitors)
  const [logs, setLogs] = useState<TerminalLog[]>([
    {
      id: 'a',
      timestamp: initialLogTime,
      type: 'success',
      message: 'AEROLAB EMBEDDED RTOS V9.1 INITIAL BLOCK LOADED SUCCESSFULLY.'
    },
    {
      id: 'b',
      timestamp: initialLogTime,
      type: 'warning',
      message: 'ATTENTION: CURRENT VCC VOLTAGE VALUE [5.0V] MISMATCH AT MPU_V_IN PIN NODE!'
    },
    {
      id: 'c',
      timestamp: initialLogTime,
      type: 'info',
      message: 'SPI AND I2C CHANNELS POLLED. WAITING FOR ENGINEERING CALIBRATION...'
    }
  ]);

  const resolveVoltageConflict = () => {
    setIsVoltageConflictResolved(true);
    // Remove signal crosstalk warnings from logs as things are cleaned
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0A0A0B] text-white overflow-hidden select-none font-sans">
      
      {/* Immersive CRT Grid Wallpaper Overlay */}
      <div className="absolute inset-0 bg-[#0A0A0B] opacity-[0.98] pointer-events-none z-0 blueprint-grid" />
      
      {/* Master Top Control Deck Header */}
      <header className="h-14 glass-panel border-x-0 border-t-0 flex items-center justify-between px-6 z-20 bg-void/80 shrink-0 select-none">
        
        {/* Logo and Titles */}
        <div className="flex items-center gap-3">
          <div className="p-2 rounded bg-[#00F2FF]/10 text-[#00F2FF] border border-[#00F2FF]/20 shadow-[0_0_12px_rgba(0,242,255,0.1)]">
            <CircuitBoard className="w-5 h-5 text-[#00F2FF]" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-sm font-bold tracking-[0.15em] text-[#00F2FF] uppercase flex items-center gap-1">
              AeroLab Systems
            </h1>
            <span className="text-[10px] font-mono uppercase text-on-surface-variant/60 tracking-widest mt-0.5">Avionics Test Harness Suite - M4_Core V9.1</span>
          </div>
        </div>

        {/* Action Panel Tab buttons */}
        <nav className="flex h-full items-center gap-1.5 px-2">
          
          <button
            id="tab-wiring"
            onClick={() => setActiveTab('wiring')}
            className={`flex items-center gap-2 px-4 h-9 font-mono text-xs uppercase cursor-pointer rounded border transition-all duration-150 ${
              activeTab === 'wiring'
                ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-[#00F2FF]/30 shadow-[0_0_10px_rgba(0,242,255,0.12)] font-semibold'
                : 'border-transparent text-on-surface-variant hover:text-white hover:bg-surface-variant/20'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Wiring Engine
          </button>

          <button
            id="tab-pcb"
            onClick={() => setActiveTab('pcb')}
            className={`flex items-center gap-2 px-4 h-9 font-mono text-xs uppercase cursor-pointer rounded border transition-all duration-150 ${
              activeTab === 'pcb'
                ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-[#00F2FF]/30 shadow-[0_0_10px_rgba(0,242,255,0.12)] font-semibold'
                : 'border-transparent text-on-surface-variant hover:text-white hover:bg-surface-variant/20'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            PCB Visualizer
          </button>

          <button
            id="tab-oscilloscope"
            onClick={() => setActiveTab('oscilloscope')}
            className={`flex items-center gap-2 px-4 h-9 font-mono text-xs uppercase cursor-pointer rounded border transition-all duration-150 ${
              activeTab === 'oscilloscope'
                ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-[#00F2FF]/30 shadow-[0_0_10px_rgba(0,242,255,0.12)] font-semibold'
                : 'border-transparent text-on-surface-variant hover:text-white hover:bg-surface-variant/20'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Oscilloscope
          </button>

          <button
            id="tab-mission"
            onClick={() => setActiveTab('mission')}
            className={`flex items-center gap-2 px-4 h-9 font-mono text-xs uppercase cursor-pointer rounded border transition-all duration-150 ${
              activeTab === 'mission'
                ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-[#00F2FF]/30 shadow-[0_0_10px_rgba(0,242,255,0.12)] font-semibold'
                : 'border-transparent text-on-surface-variant hover:text-white hover:bg-surface-variant/20'
            }`}
          >
            <Rocket className="w-3.5 h-3.5" />
            Mission Control
          </button>

          <button
            id="tab-diagnostics"
            onClick={() => setActiveTab('ai-diagnose')}
            className={`flex items-center gap-2 px-4 h-9 font-mono text-xs uppercase cursor-pointer rounded border transition-all duration-150 ${
              activeTab === 'ai-diagnose'
                ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-[#00F2FF]/40 shadow-[0_0_12px_rgba(0,242,255,0.15)] font-semibold'
                : 'border-transparent text-on-surface-variant hover:text-[#00F2FF] hover:bg-surface-variant/15'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#00F2FF]" />
            AI Avionics Core
          </button>
        </nav>

        {/* Micro Telemetry Right info widget */}
        <div className="flex items-center gap-4 text-xs font-mono select-none">
          <div className="flex items-center gap-2 text-[#00FF41]">
            <span className="w-2 h-2 rounded-full bg-[#00FF41] animate-ping" />
            <span>CORE_BUS: ONLINE</span>
          </div>
          <div className="h-4 w-[1px] bg-outline-variant/35" />
          <span className="text-on-surface-variant/50">MEMS: NOMINAL</span>
        </div>
      </header>

      {/* Screen container viewports wrapper with CRT filters */}
      <main className="flex-1 flex overflow-hidden relative z-10 select-none scanline-effect bg-[#0A0A0B]/20">
        
        {/* Render selected view dynamically */}
        {activeTab === 'wiring' && (
          <WiringEngine 
            logs={logs}
            setLogs={setLogs}
            isVoltageConflictResolved={isVoltageConflictResolved}
            resolveVoltageConflict={resolveVoltageConflict}
            selectedProtocol={selectedProtocol}
            setSelectedProtocol={setSelectedProtocol}
          />
        )}

        {activeTab === 'pcb' && (
          <PCBVisualizer 
            logs={logs}
            setLogs={setLogs}
            isGeneratingDrc={isGeneratingDrc}
            setIsGeneratingDrc={setIsGeneratingDrc}
            drcReport={drcReport}
            setDrcReport={setDrcReport}
          />
        )}

        {activeTab === 'oscilloscope' && (
          <OscilloscopeView 
            logs={logs}
            setLogs={setLogs}
          />
        )}

        {activeTab === 'mission' && (
          <MissionControl 
            logs={logs}
            setLogs={setLogs}
          />
        )}

        {activeTab === 'ai-diagnose' && (
          <AIDiagnosticsView 
            logs={logs}
            setLogs={setLogs}
            isVoltageConflictResolved={isVoltageConflictResolved}
            selectedProtocol={selectedProtocol}
          />
        )}
      </main>
    </div>
  );
}
