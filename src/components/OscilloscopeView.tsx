import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, 
  Settings, 
  HelpCircle, 
  TrendingUp, 
  TrendingDown,
  RotateCw,
  Gauge
} from 'lucide-react';
import { TerminalLog } from '../types';

interface OscilloscopeViewProps {
  logs: TerminalLog[];
  setLogs: React.Dispatch<React.SetStateAction<TerminalLog[]>>;
}

export default function OscilloscopeView({
  logs,
  setLogs
}: OscilloscopeViewProps) {
  const [activeSource, setActiveSource] = useState<'sda' | 'scl' | 'sck' | 'rx'>('sda');
  const [timebaseScale, setTimebaseScale] = useState(50); // Mapped to 500ms/div initially
  const [coarseScale, setCoarseScale] = useState(60);
  const [offsetValue, setOffsetValue] = useState(40);
  
  // Animation offsets
  const [phaseOffset, setPhaseOffset] = useState(0);
  const [triggerLineX, setTriggerLineX] = useState(65); // Trigger line x-coordinate percentage
  const [edgeSlope, setEdgeSlope] = useState<'up' | 'down'>('up');
  const [logicMode, setLogicMode] = useState(true);

  // Knob rotation angle state simulating a rotary knob
  const [knobRotation, setKnobRotation] = useState(45);

  const requestRef = useRef<number | null>(null);

  // Animating the phase offset to make the waves look live
  useEffect(() => {
    const animate = () => {
      setPhaseOffset((prev) => (prev + 0.15) % 360);
      requestRef.current = requestAnimationFrame(animate);
    };
    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // Compute wave paths based on selected source coordinates constraints
  const getSinePath = () => {
    const points = [];
    // Adjust frequency and amplitude based on selected source & controls
    const freq = (activeSource === 'sda' ? 0.05 : activeSource === 'scl' ? 0.09 : activeSource === 'sck' ? 0.13 : 0.03) * (timebaseScale / 45);
    const amp = 20 * (coarseScale / 50);
    const midY = 50 + (offsetValue - 40) * 0.5;

    for (let x = 0; x <= 1000; x += 5) {
      const y = midY + Math.sin(x * freq + phaseOffset) * amp;
      points.push(`${x},${y}`);
    }
    return `M ${points.join(' L ')}`;
  };

  const getPwmPath = () => {
    const points = [];
    const interval = 120 * (timebaseScale / 50);
    const highY = 25 + (offsetValue - 40) * 0.3;
    const lowY = 75 + (offsetValue - 40) * 0.3;
    
    // Create animated square cycles
    const phaseShift = (phaseOffset * 8) % interval;
    let currX = -phaseShift;
    let isHigh = true;

    points.push(`M 0,${isHigh ? highY : lowY}`);

    while (currX < 1100) {
      const nextX = currX + interval;
      points.push(`L ${currX},${isHigh ? highY : lowY}`);
      points.push(`L ${currX},${isHigh ? lowY : highY}`);
      isHigh = !isHigh;
      currX = nextX;
    }
    return points.join(' ');
  };

  const getRandomNoisePath = () => {
    const points = [];
    const seed = phaseOffset * 5;
    for (let x = 0; x <= 1000; x += 15) {
      // Simulate random fluctuations scaled around center ground line
      const noise = (Math.sin(x * 0.5 + seed) * Math.cos(x * 0.15 - seed)) * 4;
      points.push(`${x},${25 + noise}`);
    }
    return `M ${points.join(' L ')}`;
  };

  // Source selection helper with dynamic logging
  const selectSource = (source: 'sda' | 'scl' | 'sck' | 'rx', name: string) => {
    setActiveSource(source);
    const srcLog: TerminalLog = {
      id: String(Date.now()),
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      type: 'data',
      message: `OSCILLOSCOPE MATRIX CONNECTED TO NODE: [${name.toUpperCase()}]`
    };
    setLogs(prev => [srcLog, ...prev.slice(0, 15)]);
  };

  // Handle trigger slider interaction
  const handleTriggerDrag = (e: React.MouseEvent<HTMLDivElement>) => {
    const parentContainer = e.currentTarget;
    const rect = parentContainer.getBoundingClientRect();
    const xPercent = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
    setTriggerLineX(xPercent);
  };

  return (
    <div className="flex-1 flex overflow-hidden relative" style={{ userSelect: 'none' }}>
      
      {/* Left Sidebar: Scope input directories */}
      <aside className="w-64 bg-surface-container-low/55 backdrop-blur-md border-r border-outline-variant/20 flex flex-col shrink-0 z-15">
        <div className="p-6 border-b border-outline-variant/10">
          <h2 className="font-mono text-xs uppercase text-[#00F2FF] mb-1 font-bold">Signal Inputs</h2>
          <p className="text-[10px] font-mono text-on-surface-variant/50 tracking-wide uppercase">Core Scope Probes</p>
        </div>

        <div className="flex-1 py-4">
          <div className="px-3 mb-5">
            <span className="text-[10px] font-mono uppercase text-on-surface-variant/40 tracking-widest mb-3 block">Input Sources</span>
            
            <div className="space-y-1">
              <button 
                onClick={() => selectSource('sda', 'I2C SDA')}
                className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-mono uppercase transition-all duration-150 cursor-pointer ${
                  activeSource === 'sda'
                    ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-r-2 border-[#00F2FF] shadow-[0_0_10px_rgba(0,242,255,0.15)]'
                    : 'text-on-surface-variant hover:text-white hover:bg-surface-variant/15'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>I2C SDA</span>
              </button>

              <button 
                onClick={() => selectSource('scl', 'I2C SCL')}
                className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-mono uppercase transition-all duration-150 cursor-pointer ${
                  activeSource === 'scl'
                    ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-r-2 border-[#00F2FF] shadow-[0_0_10px_rgba(0,242,255,0.15)]'
                    : 'text-on-surface-variant hover:text-white hover:bg-surface-variant/15'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>I2C SCL</span>
              </button>

              <button 
                onClick={() => selectSource('sck', 'SPI SCK')}
                className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-mono uppercase transition-all duration-150 cursor-pointer ${
                  activeSource === 'sck'
                    ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-r-2 border-[#00F2FF] shadow-[0_0_10px_rgba(0,242,255,0.15)]'
                    : 'text-on-surface-variant hover:text-white hover:bg-surface-variant/15'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>SPI SCK</span>
              </button>

              <button 
                onClick={() => selectSource('rx', 'UART RX')}
                className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-mono uppercase transition-all duration-150 cursor-pointer ${
                  activeSource === 'rx'
                    ? 'bg-[#00F2FF]/10 text-[#00F2FF] border-r-2 border-[#00F2FF] shadow-[0_0_10px_rgba(0,242,255,0.15)]'
                    : 'text-on-surface-variant hover:text-white hover:bg-surface-variant/15'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>UART RX</span>
              </button>
            </div>
          </div>

          {/* Stats read */}
          <div className="px-4 mt-8">
            <span className="text-[10px] font-mono uppercase text-on-surface-variant/40 tracking-widest mb-3 block">Signal Statistics</span>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-void/40 p-2 border border-outline-variant/15 rounded">
                <p className="text-[9px] font-mono text-on-surface-variant/60">FREQ</p>
                <p className="text-xs font-mono font-bold text-[#00F2FF]">
                  {activeSource === 'sda' && '42.4 kHz'}
                  {activeSource === 'scl' && '84.8 kHz'}
                  {activeSource === 'sck' && '125.0 kHz'}
                  {activeSource === 'rx' && '9.6 kHz'}
                </p>
              </div>
              <div className="bg-void/40 p-2 border border-outline-variant/15 rounded">
                <p className="text-[9px] font-mono text-on-surface-variant/60">VPP INPUT</p>
                <p className="text-xs font-mono font-bold text-[#00F2FF]">
                  {activeSource === 'sda' ? '3.32 V' : activeSource === 'scl' ? '3.31 V' : '3.34 V'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-auto p-4 border-t border-outline-variant/10 space-y-1">
          <button className="w-full flex items-center gap-3 px-3 py-2 text-on-surface-variant hover:text-white hover:bg-surface-variant/20 font-mono text-xs uppercase rounded transition-all">
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </aside>

      {/* Center Scope CAD viewport */}
      <main className="flex-1 p-4 h-full flex flex-col gap-4 overflow-hidden">
        
        {/* Main Oscilloscope Grid CRT View */}
        <section 
          className="flex-1 bg-surface-container-lowest/80 border border-outline-variant/30 rounded-lg relative overflow-hidden crt-glow scanline-effect select-none flex flex-col justify-between"
          onMouseMove={(e) => {
            if (e.buttons === 1) handleTriggerDrag(e);
          }}
          style={{ cursor: 'crosshair' }}
        >
          {/* Waveform drawing SVG layer */}
          <div className="absolute inset-0 p-8 flex flex-col justify-around z-10 pointer-events-none">
            
            {/* Channel 1 (Sine in action cyan) */}
            <div className="relative h-24 w-full">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 1000 100" preserveAspectRatio="none">
                <path 
                  d={getSinePath()}
                  fill="none" 
                  stroke="#00F2FF" 
                  strokeWidth="2.4"
                  className="drop-shadow-[0_0_6px_rgba(0,242,255,0.85)]"
                />
              </svg>
              <div className="absolute top-1 left-2 bg-[#00F2FF]/15 border border-[#00F2FF]/20 px-1 font-mono text-[8px] text-[#00F2FF]">
                CH1: ANALOG SINE
              </div>
            </div>

            {/* Channel 2 (PWM in green) */}
            <div className="relative h-24 w-full opacity-90">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 1000 100" preserveAspectRatio="none">
                <path 
                  d={getPwmPath()} 
                  fill="none" 
                  stroke="#00FF41" 
                  strokeWidth="2.2"
                  className="drop-shadow-[0_0_5px_rgba(0,255,65,0.7)]"
                />
                
                {/* Micro logical markers */}
                <text x="75" y="15" fill="#00FF41" fontSize="10" className="font-mono opacity-50">1</text>
                <text x="195" y="15" fill="#00FF41" fontSize="10" className="font-mono opacity-50">0</text>
                <text x="315" y="15" fill="#00FF41" fontSize="10" className="font-mono opacity-50">1</text>
                <text x="435" y="15" fill="#00FF41" fontSize="10" className="font-mono opacity-50">0</text>
              </svg>
              <div className="absolute top-1 left-2 bg-[#00FF41]/15 border border-[#00FF41]/20 px-1 font-mono text-[8px] text-[#00FF41]">
                {logicMode ? 'CH2: DIGITAL PWM' : 'CH2: BYPASS NOISE'}
              </div>
            </div>

            {/* Channel 3: Soft noise ripple */}
            <div className="relative h-12 w-full opacity-35">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 1000 50" preserveAspectRatio="none">
                <path 
                  d={getRandomNoisePath()} 
                  fill="none" 
                  stroke="#FF3D00" 
                  strokeWidth="1.2"
                />
              </svg>
            </div>
          </div>

          {/* Dotted Scale Grid Lines overlays */}
          <div className="absolute inset-0 grid grid-cols-10 grid-rows-8 pointer-events-none opacity-20">
            {Array.from({ length: 90 }).map((_, i) => (
              <div key={i} className="border-b border-r border-[#849495]/20 h-full w-full" />
            ))}
          </div>

          {/* Trigger Line (Can be dragged horizontally by clicking) */}
          <div 
            className="absolute top-0 bottom-0 w-[1.5px] bg-[#FF3D00]/60 z-20 flex flex-col justify-start items-center cursor-ew-resize transition-all"
            style={{ left: `${triggerLineX}%` }}
          >
            <span className="bg-[#FF3D00] text-white text-[8px] font-mono px-1 rounded mt-3 shadow-[0_0_8px_#FF3D00] select-none font-bold">TRIG</span>
          </div>

          {/* Real-time metrics readouts at the bottom corner */}
          <div className="absolute bottom-4 right-4 flex gap-4 pointer-events-none z-10 font-mono">
            <div className="text-right">
              <p className="text-[9px] text-on-surface-variant/50">SAMPLE RATE</p>
              <p className="text-xs font-bold text-[#00F2FF]">2.5 GS/s</p>
            </div>
            <div className="text-right">
              <p className="text-[9px] text-on-surface-variant/50 font-bold">MODE</p>
              <p className="text-xs font-bold text-[#00FF41]">RUNNING</p>
            </div>
          </div>
        </section>

        {/* FFT Peaks Analyzer bottom window */}
        <section className="h-20 bg-[#0E0E0F] border border-outline-variant/20 rounded p-2.5 flex flex-col justify-between shrink-0 scanline-effect">
          <div className="flex justify-between items-center text-[8px] font-mono uppercase tracking-widest text-[#00FF41] z-10 select-none">
            <span>FFT Spectrum Real-Time Peaks Analysis</span>
            <span className="opacity-75">FFT_BIN_05: DECAY ACTIVE</span>
          </div>
          
          {/* Sine simulated FFT analyzer bar spectrum */}
          <div className="flex items-end gap-[1.5px] h-11 w-full mt-1 overflow-hidden z-10 px-2">
            {Array.from({ length: 48 }).map((_, i) => {
              // Dynamic peak computing based on phaseOffset
              const heightFactor = Math.abs(Math.sin((i / 8) + phaseOffset * 0.4) * Math.cos((i / 16) - phaseOffset * 0.1));
              const heightPercent = Math.max(8, Math.min(95, heightFactor * 100));

              // Highlight peaks
              const isPeak = i === 12 || i === 24 || i === 36;
              const h = isPeak ? Math.max(70, heightPercent + 10) : heightPercent;

              return (
                <div 
                  key={i} 
                  className={`flex-1 rounded-t transition-all duration-75 ${isPeak ? 'bg-[#00FF41] shadow-[0_0_8px_rgba(0,255,65,0.4)]' : 'bg-[#00FF41]/40 hover:bg-[#00FF41]/70'}`}
                  style={{ height: `${h}%` }}
                />
              );
            })}
          </div>
        </section>
      </main>

      {/* Right Controls Panel */}
      <aside className="w-80 bg-surface-container-low/55 backdrop-blur-md border-l border-outline-variant/20 z-15 p-4 flex flex-col gap-4 overflow-y-auto shrink-0">
        
        {/* Timebase Control */}
        <div className="bg-surface-container-high/40 p-3 border border-outline-variant/15 rounded-lg flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-mono text-xs uppercase text-on-surface-variant font-bold">Timebase</h3>
            <span className="text-[11px] font-mono font-bold text-[#00F2FF]">{timebaseScale * 10}ms/div</span>
          </div>

          <div className="flex flex-col items-center gap-3">
            {/* Knob rotation element */}
            <div 
              onClick={() => {
                setKnobRotation(prev => (prev + 30) % 360);
                const knobLog: TerminalLog = {
                  id: String(Date.now()),
                  timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                  type: 'info',
                  message: `ALTERED SCOPE TIMEBASE ROTARY CONTROLLER.`
                };
                setLogs(prev => [knobLog, ...prev.slice(0, 15)]);
              }}
              className="w-14 h-14 rounded-full knob-radial border-2 border-outline-variant/30 flex items-center justify-center relative cursor-pointer active:scale-95 transition-all shadow-inner hover:border-[#00F2FF]/50"
              style={{ transform: `rotate(${knobRotation}deg)` }}
            >
              {/* Core knob tick indicator */}
              <div className="w-1 h-3.5 bg-[#00F2FF] absolute top-1 rounded-full origin-bottom" />
              <div className="w-8 h-8 rounded-full bg-[#131314] flex items-center justify-center">
                <RotateCw className="w-3 h-3 text-on-surface-variant/40" />
              </div>
            </div>

            <input 
              type="range"
              min="15"
              max="95"
              value={timebaseScale}
              onChange={(e) => setTimebaseScale(Number(e.target.value))}
              className="w-full accent-[#00F2FF] bg-void/50 h-1 rounded-full appearance-none cursor-pointer"
            />
          </div>
        </div>

        {/* Voltage Scale Section */}
        <div className="bg-surface-container-high/40 p-3 border border-outline-variant/15 rounded-lg">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-mono text-xs uppercase text-on-surface-variant font-bold">Voltage Scale</h3>
            <div className="flex gap-1.5">
              <span className="px-1.5 py-0.5 bg-[#00F2FF]/15 text-[9px] text-[#00F2FF] rounded border border-[#00F2FF]/20 font-mono font-semibold">CH1</span>
              <span className="px-1.5 py-0.5 bg-surface-variant text-[9px] text-on-surface-variant/60 rounded border border-outline-variant/15 font-mono">CH2</span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-void border border-outline-variant/30 relative flex-shrink-0">
                <div className="w-1 h-2.5 bg-[#00F2FF] absolute top-1 left-1/2 -ml-0.5 rounded-full" style={{ transformOrigin: 'bottom center', transform: `rotate(${(coarseScale - 50) * 2}deg)` }} />
              </div>
              <div className="flex-1">
                <div className="flex justify-between text-[9px] font-mono text-on-surface-variant mb-1 uppercase">
                  <span>Coarse (V)</span>
                  <span className="text-[#00F2FF]">{(coarseScale / 20).toFixed(2)}V</span>
                </div>
                <input 
                  type="range"
                  min="20"
                  max="100"
                  value={coarseScale}
                  onChange={(e) => setCoarseScale(Number(e.target.value))}
                  className="w-full accent-[#00F2FF] bg-void/50 h-1 rounded-full appearance-none cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-void border border-outline-variant/30 relative flex-shrink-0">
                <div className="w-1 h-2.5 bg-[#00F2FF] absolute top-1 left-1/2 -ml-0.5 rounded-full" style={{ transformOrigin: 'bottom center', transform: `rotate(${(offsetValue - 40) * 3}deg)` }} />
              </div>
              <div className="flex-1">
                <div className="flex justify-between text-[9px] font-mono text-on-surface-variant mb-1 uppercase">
                  <span>Offset (mV)</span>
                  <span className="text-[#00F2FF]">{(offsetValue - 40) * 5} mV</span>
                </div>
                <input 
                  type="range"
                  min="10"
                  max="80"
                  value={offsetValue}
                  onChange={(e) => setOffsetValue(Number(e.target.value))}
                  className="w-full accent-[#00F2FF] bg-void/50 h-1 rounded-full appearance-none cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Trigger Options Section */}
        <div className="bg-surface-container-high/40 p-3 border border-outline-variant/15 rounded-lg flex flex-col gap-3">
          <h3 className="font-mono text-xs uppercase text-on-surface-variant font-bold">Trigger Options</h3>
          
          <div className="flex justify-between items-center p-2 bg-void/50 rounded border border-outline-variant/10">
            <span className="text-[11px] font-mono text-on-surface-variant">Logic Probe Only</span>
            <button 
              onClick={() => {
                setLogicMode(!logicMode);
                const modeLog: TerminalLog = {
                  id: String(Date.now()),
                  timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                  type: 'info',
                  message: `TRIGGER MODE RE-CONFIGURED. CH2 LOGIC PROBING: [${!logicMode ? 'ENABLED' : 'DISABLED'}]`
                };
                setLogs(prev => [modeLog, ...prev.slice(0, 15)]);
              }}
              className="w-8 h-4 bg-[#00F2FF]/20 rounded-full relative p-0.5 transition-colors cursor-pointer"
            >
              <div className={`w-3 h-3 rounded-full transition-all bg-[#00F2FF] ${logicMode ? 'ml-4' : 'ml-0'}`} />
            </button>
          </div>

          <div className="flex justify-between items-center p-2 bg-void/50 rounded border border-outline-variant/10 select-none">
            <span className="text-[11px] font-mono text-on-surface-variant">Edge Slope</span>
            <div className="flex gap-1">
              <button 
                onClick={() => setEdgeSlope('up')}
                className={`p-1.5 rounded transition-colors cursor-pointer ${edgeSlope === 'up' ? 'bg-[#00F2FF]/15 text-[#00F2FF] border border-[#00F2FF]/30' : 'text-on-surface-variant/40 hover:text-white bg-void'}`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
              <button 
                onClick={() => setEdgeSlope('down')}
                className={`p-1.5 rounded transition-colors cursor-pointer ${edgeSlope === 'down' ? 'bg-[#00F2FF]/15 text-[#00F2FF] border border-[#00F2FF]/30' : 'text-on-surface-variant/40 hover:text-white bg-void'}`}
              >
                <TrendingDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
