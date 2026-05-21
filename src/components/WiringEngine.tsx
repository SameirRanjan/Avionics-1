import React, { useState, useRef, useEffect } from 'react';
import { 
  GitFork, 
  Grid3X3, 
  Plus, 
  Minus, 
  Hand, 
  AlertTriangle, 
  Terminal, 
  GripVertical, 
  Cpu, 
  Radio, 
  Thermometer, 
  Square, 
  Search, 
  Settings, 
  BadgeHelp,
  ShieldCheck,
  Wrench,
  Activity,
  Zap
} from 'lucide-react';
import { TerminalLog } from '../types';

interface WiringEngineProps {
  logs: TerminalLog[];
  setLogs: React.Dispatch<React.SetStateAction<TerminalLog[]>>;
  isVoltageConflictResolved: boolean;
  resolveVoltageConflict: () => void;
  selectedProtocol: string;
  setSelectedProtocol: (protocol: string) => void;
}

export default function WiringEngine({
  logs,
  setLogs,
  isVoltageConflictResolved,
  resolveVoltageConflict,
  selectedProtocol,
  setSelectedProtocol
}: WiringEngineProps) {
  // Draggable Board Coordinates
  const [stmPos, setStmPos] = useState({ x: 90, y: 140 });
  const [mpuPos, setMpuPos] = useState({ x: 440, y: 190 });

  // Dragging states
  const [draggingBlock, setDraggingBlock] = useState<'stm32' | 'mpu6050' | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLDivElement>(null);

  // Snapping state
  const [snapping, setSnapping] = useState(true);

  // Canvas zoom
  const [zoom, setZoom] = useState(100);

  // Ignored warning state
  const [warningIgnored, setWarningIgnored] = useState(false);

  // Local search query for asset finding
  const [searchQuery, setSearchQuery] = useState("");

  // Handle Dragging
  const startDrag = (e: React.MouseEvent, type: 'stm32' | 'mpu6050', pos: { x: number; y: number }) => {
    e.preventDefault();
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;
    
    setDraggingBlock(type);
    setDragOffset({
      x: cursorX - pos.x,
      y: cursorY - pos.y
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingBlock || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    let newX = e.clientX - rect.left - dragOffset.x;
    let newY = e.clientY - rect.top - dragOffset.y;

    // Boundary constraints
    newX = Math.max(10, Math.min(newX, rect.width - 200));
    newY = Math.max(10, Math.min(newY, rect.height - 240));

    // Snapping to 12px grids
    if (snapping) {
      newX = Math.round(newX / 12) * 12;
      newY = Math.round(newY / 12) * 12;
    }

    if (draggingBlock === 'stm32') {
      setStmPos({ x: newX, y: newY });
    } else {
      setMpuPos({ x: newX, y: newY });
    }
  };

  const stopDrag = () => {
    if (draggingBlock) {
      // Add a status packet trace to terminal when moved
      const logMsg: TerminalLog = {
        id: String(Date.now()),
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        type: 'info',
        message: `RE-LOCATED NODE ${draggingBlock === 'stm32' ? 'STM32_MCU' : 'MPU_SENSOR'} TO GRID SYSTEM: [${
          draggingBlock === 'stm32' ? `${stmPos.x}, ${stmPos.y}` : `${mpuPos.x}, ${mpuPos.y}`
        }]`
      };
      setLogs(prev => [logMsg, ...prev.slice(0, 15)]);
    }
    setDraggingBlock(null);
  };

  // Compute bezier curve anchor points for electrical lines
  // Pins originate on STM32 right edge (X + width) and land on MPU6050 left edge (X)
  const stmPinX = stmPos.x + 192; // STM32 width
  const mpuPinX = mpuPos.x;

  const stmPinsY = [
    stmPos.y + 45,  // Pin 1: VCC
    stmPos.y + 85,  // Pin 2: GND
    stmPos.y + 125, // Pin 3: SDA
    stmPos.y + 165  // Pin 4: SCL
  ];

  const mpuPinsY = [
    mpuPos.y + 40,  // Pin 1: VCC
    mpuPos.y + 70,  // Pin 2: GND
    mpuPos.y + 100, // Pin 3: SDA
    mpuPos.y + 130  // Pin 4: SCL
  ];

  // Helper to draw clean quad curves
  const getCurvePath = (x1: number, y1: number, x2: number, y2: number) => {
    const midX = (x1 + x2) / 2;
    const controlY = Math.min(y1, y2) - 35;
    return `M ${x1} ${y1} Q ${midX} ${controlY} ${x2} ${y2}`;
  };

  const componentsList = [
    { id: 'stm32', name: 'STM32 Nucleo', description: 'Cortex-M4 84MHz Development Board', icon: 'developer_board' },
    { id: 'arduino', name: 'Arduino Uno R4', description: 'RA4M1 32-bit MCU with LED Matrix', icon: 'memory' },
    { id: 'mpu6050', name: 'MPU6050 IMU', description: '6-Axis Gyroscope and Accelerometer', icon: 'sensors' },
    { id: 'bmp280', name: 'BMP280 Sensor', description: 'Digital Barometric Pressure Sensor', icon: 'thermostat' },
    { id: 'sx1278', name: 'SX1278 LoRa', description: '433MHz Long Range Radio Module', icon: 'antenna' },
    { id: 'breadboard', name: 'Breadboard', description: 'Standard 830-point breadboard', icon: 'grid_view' },
  ];

  const filteredComponents = componentsList.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 flex overflow-hidden relative" style={{ userSelect: 'none' }}>
      
      {/* Left Sidebar: Components Library */}
      <aside className="w-64 bg-surface-container-low/55 backdrop-blur-md border-r border-outline-variant/20 flex flex-col z-15 shrink-0">
        <div className="p-4 border-b border-outline-variant/15 flex flex-col gap-3">
          <div>
            <span className="text-[10px] uppercase font-mono tracking-widest text-[#00F2FF] font-semibold">Active Suite</span>
            <h2 className="text-lg font-bold text-white tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#00F2FF]" /> AeroLab Engine
            </h2>
          </div>
          
          {/* Quick search inside current view */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-on-surface-variant/50" />
            <input
              type="text"
              placeholder="Filter Library..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-void/50 border border-outline-variant/20 rounded pl-8 pr-3 py-1.5 text-xs text-on-surface focus:outline-none focus:border-[#00F2FF] uppercase placeholder-on-surface-variant/40"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-2">
          <div className="text-[10px] text-outline px-2 tracking-widest uppercase mb-1">Component Library</div>
          {filteredComponents.map((component) => {
            const isStm = component.id === 'stm32';
            const isMpu = component.id === 'mpu6050';
            const isActive = isStm || isMpu;

            return (
              <div
                key={component.id}
                onClick={() => {
                  // Add log statement about selection
                  const newLog: TerminalLog = {
                    id: String(Date.now()),
                    timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                    type: 'success',
                    message: `ACCESSED DESCRIPTOR FROM PROTOCOL LIBRARY: [${component.name.toUpperCase()}]`
                  };
                  setLogs(prev => [newLog, ...prev.slice(0, 15)]);
                }}
                className={`group cursor-pointer p-3 rounded border transition-all ${
                  isActive 
                    ? 'border-[#00F2FF]/20 bg-[#00F2FF]/5 hover:bg-[#00F2FF]/10' 
                    : 'border-transparent hover:border-outline-variant/30 hover:bg-surface-variant/20'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`p-1.5 rounded ${isActive ? 'text-[#00F2FF] bg-[#00F2FF]/10' : 'text-on-surface-variant'}`}>
                    {isStm && <Cpu className="w-4 h-4" />}
                    {isMpu && <Radio className="w-4 h-4" />}
                    {component.id === 'arduino' && <Cpu className="w-4 h-4 opacity-75" />}
                    {component.id === 'bmp280' && <Thermometer className="w-4 h-4" />}
                    {component.id === 'sx1278' && <Radio className="w-4 h-4 opacity-75" />}
                    {component.id === 'breadboard' && <Square className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-mono font-bold uppercase transition-colors ${isActive ? 'text-[#00F2FF]' : 'text-on-surface-variant group-hover:text-white'}`}>
                      {component.name}
                    </p>
                    <p className="text-[10px] text-on-surface-variant/75 truncate mt-0.5">{component.description}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 border-t border-outline-variant/10 mt-auto flex flex-col gap-1">
          <button className="flex items-center gap-3 p-2 text-[11px] text-on-surface-variant hover:text-white hover:bg-surface-variant/25 rounded transition-all font-mono uppercase">
            <Settings className="w-3.5 h-3.5" /> Settings
          </button>
          <button className="flex items-center gap-3 p-2 text-[11px] text-on-surface-variant hover:text-white hover:bg-surface-variant/25 rounded transition-all font-mono uppercase">
            <BadgeHelp className="w-3.5 h-3.5" /> Support
          </button>
        </div>
      </aside>

      {/* Center Interactive Wiring Space */}
      <main className="flex-1 flex flex-col relative overflow-hidden h-full">
        
        {/* Toolbars */}
        <div className="h-12 glass-panel border-x-0 border-t-0 flex items-center justify-between px-4 shrink-0 z-10 bg-void/70">
          <div className="flex gap-2">
            <button
              onClick={() => {
                const textLog: TerminalLog = {
                  id: String(Date.now()),
                  timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                  type: 'info',
                  message: `RACING ROUTING ENGINE KERNEL... EXECUTING HEURISTIC PATHFINDER.`
                };
                setLogs(prev => [textLog, ...prev.slice(0, 15)]);
              }}
              className="p-1.5 px-3 rounded hover:bg-surface-variant/30 text-on-surface-variant flex items-center gap-2 border border-outline-variant/20 transition-all text-xs font-mono uppercase cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5 text-[#00F2FF]" />
              Auto-Route
            </button>
            <button
              onClick={() => {
                setSnapping(prev => !prev);
                const snapLog: TerminalLog = {
                  id: String(Date.now()),
                  timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                  type: 'info',
                  message: `MAGNETIC GRID SNAPPING: [${!snapping ? 'ENABLED' : 'DISABLED'}]`
                };
                setLogs(prev => [snapLog, ...prev.slice(0, 15)]);
              }}
              className={`p-1.5 px-3 rounded flex items-center gap-2 border text-xs font-mono uppercase cursor-pointer transition-all ${
                snapping 
                  ? 'text-[#00F2FF] border-[#00F2FF]/30 bg-[#00F2FF]/10 shadow-[0_0_8px_rgba(0,242,255,0.1)]' 
                  : 'text-on-surface-variant border-outline-variant/20 hover:bg-surface-variant/20'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              Snapping
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center bg-surface-container-high/60 rounded px-2 py-1 gap-2 border border-outline-variant/20">
              <button 
                onClick={() => setZoom(prev => Math.max(50, prev - 10))}
                className="hover:text-[#00F2FF] text-on-surface-variant transition-colors p-0.5 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-xs text-on-surface min-w-[32px] text-center">{zoom}%</span>
              <button 
                onClick={() => setZoom(prev => Math.min(150, prev + 10))}
                className="hover:text-[#00F2FF] text-on-surface-variant transition-colors p-0.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <button className="p-1.5 rounded hover:bg-surface-variant/30 text-on-surface-variant p-1 cursor-pointer">
              <Hand className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Warning Banner block */}
        {!isVoltageConflictResolved && !warningIgnored && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 w-[90%] max-w-lg px-4 py-3 bg-[#FF3D00]/12 backdrop-blur-md border border-[#FF3D00] rounded flex items-center justify-between shadow-[0_0_20px_rgba(255,61,0,0.18)] animate-pulse">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[#FF3D00] shrink-0" />
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold uppercase text-[#FF3D00]">Voltage Conflict Detected</p>
                <p className="text-[10px] text-on-surface-variant/90 truncate font-mono uppercase">Node MCU_VCC [3.3V] CONFLICT WITH SENSOR_VCC [5.0V]</p>
              </div>
            </div>
            <button 
              onClick={() => {
                setWarningIgnored(true);
                const logIg: TerminalLog = {
                  id: String(Date.now()),
                  timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                  type: 'warning',
                  message: `OVERRODE VOLTAGE COMPATIBILITY CHECK. SYSTEM PROCEEDING IN WARNED BYPASS MODE.`
                };
                setLogs(prev => [logIg, ...prev.slice(0, 15)]);
              }}
              className="font-mono text-[9px] uppercase text-white border border-white/20 px-2 py-1 rounded hover:bg-white/10 shrink-0 transition-colors"
            >
              Ignore
            </button>
          </div>
        )}

        {/* Canvas Area with Grids and draggables */}
        <div 
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseUp={stopDrag}
          onMouseLeave={stopDrag}
          className="flex-1 grid-bg relative w-full h-full overflow-hidden"
          style={{ cursor: draggingBlock ? 'grabbing' : 'auto' }}
        >
          {/* Zoom container */}
          <div 
            className="w-full h-full absolute inset-0 transition-transform duration-100 origin-center"
            style={{ transform: `scale(${zoom / 100})` }}
          >
            {/* SVG Wires Layer */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
              {/* Wire 1: VCC */}
              <path
                d={getCurvePath(stmPinX, stmPinsY[0], mpuPinX, mpuPinsY[0])}
                fill="none"
                stroke={isVoltageConflictResolved ? "#00FF41" : "#FF3D00"}
                strokeWidth="1.8"
                opacity={isVoltageConflictResolved ? "0.75" : "0.9"}
                className={isVoltageConflictResolved ? "" : "stroke-current text-[#FF3D00] drop-shadow-[0_0_6px_#FF3D00]"}
              />
              <circle r="3.5" fill={isVoltageConflictResolved ? "#00FF41" : "#FF3D00"}>
                <animateMotion
                  dur="1.8s"
                  repeatCount="indefinite"
                  path={getCurvePath(stmPinX, stmPinsY[0], mpuPinX, mpuPinsY[0])}
                />
              </circle>

              {/* Wire 2: GND */}
              <path
                d={getCurvePath(stmPinX, stmPinsY[1], mpuPinX, mpuPinsY[1])}
                fill="none"
                stroke="#849495"
                strokeWidth="1.8"
                opacity="0.6"
              />

              {/* Wire 3: SDA (Cyan Data Pulse) */}
              <path
                d={getCurvePath(stmPinX, stmPinsY[2], mpuPinX, mpuPinsY[2])}
                fill="none"
                stroke="#00F2FF"
                strokeWidth="1.8"
                opacity="0.85"
                className="drop-shadow-[0_0_4px_rgba(0,242,255,0.4)]"
              />
              <circle r="3" fill="#ffffff" className="shadow">
                <animateMotion
                  dur="1.3s"
                  repeatCount="indefinite"
                  path={getCurvePath(stmPinX, stmPinsY[2], mpuPinX, mpuPinsY[2])}
                />
              </circle>

              {/* Wire 4: SCL (Cyan Data Pulse) */}
              <path
                d={getCurvePath(stmPinX, stmPinsY[3], mpuPinX, mpuPinsY[3])}
                fill="none"
                stroke="#00F2FF"
                strokeWidth="1.8"
                opacity="0.85"
                className="drop-shadow-[0_0_4px_rgba(0,242,255,0.4)]"
              />
              <circle r="3" fill="#ffffff" className="shadow">
                <animateMotion
                  begin="0.65s"
                  dur="1.3s"
                  repeatCount="indefinite"
                  path={getCurvePath(stmPinX, stmPinsY[3], mpuPinX, mpuPinsY[3])}
                />
              </circle>
            </svg>

            {/* Draggable STM32 Nucleo Board */}
            <div 
              style={{ left: `${stmPos.x}px`, top: `${stmPos.y}px` }}
              className={`absolute w-48 h-64 glass-panel rounded p-2 flex flex-col transition-shadow duration-150 z-10 ${
                draggingBlock === 'stm32' ? 'scale-[1.01] shadow-[0_0_24px_rgba(0,242,255,0.15)] border-[#00F2FF]' : 'hover:border-outline-variant'
              }`}
            >
              <div 
                onMouseDown={(e) => startDrag(e, 'stm32', stmPos)}
                className="flex justify-between items-center mb-1.5 px-1 cursor-grab active:cursor-grabbing text-[#00F2FF] border-b border-outline-variant/10 pb-1"
              >
                <div className="flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-mono text-[10px] uppercase font-bold tracking-wide">STM32 Nucleo</span>
                </div>
                <GripVertical className="w-3.5 h-3.5 text-on-surface-variant/50 shrink-0" />
              </div>

              <div className="flex-1 bg-void/50 rounded border border-outline-variant/10 relative overflow-hidden flex flex-col p-2">
                
                {/* Visual schematic inside */}
                <div className="absolute inset-0 bg-gradient-to-br from-[#00F2FF]/5 to-transparent pointer-events-none" />
                
                <div className="text-[9px] text-[#00F2FF]/70 font-mono tracking-tighter uppercase">MCU_CORE_U1</div>
                <div className="text-[8px] text-on-surface-variant font-mono uppercase mb-2">ARM CORTEX-M4</div>

                {/* Circuit Grid Art */}
                <div className="flex-1 rounded border border-outline-variant/5 bg-void/30 p-1 relative flex flex-col justify-center items-center">
                  <div className="w-12 h-12 rounded border border-[#00F2FF]/10 bg-[#00F2FF]/5 flex items-center justify-center">
                    <Zap className="w-6 h-6 text-[#00F2FF]/40 animate-pulse" />
                  </div>
                  <div className="text-[7px] text-on-surface-variant/40 font-mono mt-2 tracking-widest uppercase">SYS_CLK: 84.00MHZ</div>
                </div>

                <div className="flex justify-between items-center text-[8px] font-mono border-t border-outline-variant/10 pt-1 mt-1 text-on-surface-variant">
                  <span>VCC:</span>
                  <span className={isVoltageConflictResolved ? "text-telemetry-green" : "text-safety-orange"}>
                    {isVoltageConflictResolved ? "3.3V [OK]" : "3.3V [ERR]"}
                  </span>
                </div>

                {/* Pin connection nodes label mapping */}
                <div className="absolute right-0 top-0 bottom-0 w-5 flex flex-col justify-around py-3 bg-void/70 border-l border-outline-variant/10">
                  <div className="w-3 h-2 bg-safety-orange/40 rounded-l node-glow transition-all" title="VCC: 3.3V power link">
                    <div className={`w-1 h-1 rounded-full mx-auto my-0.5 ${isVoltageConflictResolved ? 'bg-telemetry-green' : 'bg-safety-orange animate-ping'}`} />
                  </div>
                  <div className="w-3 h-2 bg-on-surface-variant/40 rounded-l node-glow transition-all" title="GND: Ground link" />
                  <div className="w-3 h-2 bg-[#00F2FF]/40 rounded-l node-glow transition-all" title="SDA: I2C Data line" />
                  <div className="w-3 h-2 bg-[#00F2FF]/40 rounded-l node-glow transition-all" title="SCL: I2C Clock line" />
                </div>
              </div>
            </div>

            {/* Draggable MPU6050 Accelerometer Sensor Board */}
            <div 
              style={{ left: `${mpuPos.x}px`, top: `${mpuPos.y}px` }}
              className={`absolute w-36 h-48 glass-panel rounded p-2 flex flex-col transition-shadow duration-150 z-10 ${
                draggingBlock === 'mpu6050' ? 'scale-[1.01] shadow-[0_0_24px_rgba(0,242,255,0.15)] border-[#00F2FF]' : 'hover:border-outline-variant'
              }`}
            >
              <div 
                onMouseDown={(e) => startDrag(e, 'mpu6050', mpuPos)}
                className="flex justify-between items-center mb-1.5 px-1 cursor-grab active:cursor-grabbing text-on-surface border-b border-outline-variant/10 pb-1"
              >
                <div className="flex items-center gap-1">
                  <Radio className="w-3 h-3 text-[#00F2FF]" />
                  <span className="font-mono text-[9px] uppercase font-bold tracking-wide">MPU6050 IMU</span>
                </div>
                <GripVertical className="w-3 h-3 text-on-surface-variant/50 shrink-0" />
              </div>

              <div className="flex-1 bg-void/50 rounded border border-outline-variant/10 relative flex flex-col p-1.5">
                <div className="text-[7.5px] text-on-surface-variant font-mono tracking-tight uppercase">I2C_SLAVE_ADDR: 0x68</div>
                
                <div className="flex-1 flex flex-col items-center justify-center p-1 border border-outline-variant/5 my-1">
                  <Activity className="w-6 h-6 text-[#00F2FF]/20 animate-pulse" />
                  <div className="text-[7px] text-on-surface-variant/40 font-mono text-center mt-1">6-AXIS MEMS</div>
                </div>

                <div className="flex justify-between items-center text-[7.5px] font-mono border-t border-outline-variant/10 pt-1 text-on-surface-variant">
                  <span>VCC SUPP:</span>
                  <span className={isVoltageConflictResolved ? "text-telemetry-green" : "text-safety-orange"}>
                    {isVoltageConflictResolved ? "3.3V" : "5.0V"}
                  </span>
                </div>

                {/* Left side node pins */}
                <div className="absolute left-0 top-0 bottom-0 w-5 flex flex-col justify-around py-3 bg-void/70 border-r border-outline-variant/10">
                  <div className="w-3 h-2 bg-on-surface-variant/40 rounded-r node-glow transition-all" title="VCC Input" />
                  <div className="w-3 h-2 bg-on-surface-variant/40 rounded-r node-glow transition-all" title="GND Reference" />
                  <div className="w-3 h-2 bg-[#00F2FF]/40 rounded-r node-glow transition-all" title="SDA Node" />
                  <div className="w-3 h-2 bg-[#00F2FF]/40 rounded-r node-glow transition-all" title="SCL Node" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Engine Console / Log Terminal at the bottom */}
        <div className="h-44 glass-panel border-x-0 border-b-0 p-3 flex flex-col bg-void/70 z-10 shrink-0">
          <div className="flex items-center justify-between pb-1 border-b border-outline-variant/10 mb-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#00F2FF]" />
              <span className="font-mono text-xs uppercase text-[#00F2FF] tracking-widest font-bold">Engine Console</span>
            </div>
            <div className="text-[9px] font-mono uppercase text-[#00FF41]">SYSTEM LINK: ACTIVE</div>
          </div>
          <div className="font-mono text-[11px] text-on-surface-variant space-y-1 overflow-y-auto flex-1 pr-1">
            {logs.map((log) => {
              let color = 'text-white';
              if (log.type === 'error' || log.type === 'warning') color = 'text-safety-orange';
              if (log.type === 'success') color = 'text-[#00FF41]';
              if (log.type === 'data') color = 'text-[#00F2FF]';

              return (
                <p key={log.id} className="leading-relaxed">
                  <span className="text-on-surface-variant/50 mr-2">[{log.timestamp}]</span>
                  <span className={color}>{log.message}</span>
                </p>
              );
            })}
            <p className="flex items-center gap-1 pt-1">
              <span className="text-[#00F2FF]">&gt;_</span>
              <span className="inline-block w-1.5 h-3.5 bg-[#00F2FF] blink align-middle"></span>
            </p>
          </div>
        </div>
      </main>

      {/* Right Sidebar: AI Wiring Analyzer */}
      <aside className="w-80 bg-surface-container-low/55 backdrop-blur-md border-l border-outline-variant/20 z-15 flex flex-col shrink-0">
        <div className="p-4 border-b border-outline-variant/15 flex flex-col gap-1">
          <h2 className="font-mono text-sm uppercase text-[#00F2FF] font-bold flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#00F2FF] animate-pulse"></span>
            AI Wiring Analyzer
          </h2>
          <p className="text-[10px] text-on-surface-variant/60 uppercase font-mono mt-0.5">Automated Circuit Inspection State</p>
        </div>

        <div className="flex-1 p-4 overflow-y-auto space-y-5">
          {/* Connection Details */}
          <div className="space-y-2">
            <h3 className="text-[10px] text-outline tracking-wider uppercase font-bold">Active Channel: I2C_01</h3>
            <div className="glass-panel rounded-lg p-3 space-y-3 border-outline-variant/20">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-on-surface-variant uppercase">SDA (Data)</span>
                <span className="text-[#00F2FF] font-bold">P_C4 ↔ PIN_4</span>
              </div>
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-on-surface-variant uppercase">SCL (Clock)</span>
                <span className="text-[#00F2FF] font-bold">P_C5 ↔ PIN_3</span>
              </div>
              
              <div className="pt-2">
                <div className="h-1.5 bg-void/50 rounded overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-cyber-cyan to-blue-500 rounded transition-all duration-300 shadow-[0_0_8px_#00F2FF]"
                    style={{ width: isVoltageConflictResolved ? '42%' : '74%' }}
                  />
                </div>
                <div className="flex justify-between text-[9px] uppercase font-mono text-on-surface-variant/75 mt-1.5">
                  <span>I2C Bus Load</span>
                  <span className="font-bold text-white">{isVoltageConflictResolved ? "42%" : "74%"}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Protocol Selection */}
          <div className="space-y-2">
            <h3 className="text-[10px] text-outline tracking-wider uppercase font-bold">Protocol Connection</h3>
            <div className="grid grid-cols-3 gap-2">
              {['I2C', 'SPI', 'UART'].map((proto) => {
                const isActive = selectedProtocol === proto;
                return (
                  <button
                    key={proto}
                    onClick={() => {
                      setSelectedProtocol(proto);
                      const protoLog: TerminalLog = {
                        id: String(Date.now()),
                        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                        type: 'success',
                        message: `WIRING PROXIMAL ROUTER RE-CONFIGURED FOR PROTOCOL: [${proto}]`
                      };
                      setLogs(prev => [protoLog, ...prev.slice(0, 15)]);
                    }}
                    className={`flex flex-col items-center p-2 rounded border cursor-pointer transition-all ${
                      isActive 
                        ? 'border-[#00F2FF] bg-[#00F2FF]/10 text-[#00F2FF] shadow-[0_0_8px_rgba(0,242,255,0.1)]' 
                        : 'border-outline-variant/20 text-on-surface-variant hover:border-[#00F2FF]/50'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold">{proto}</span>
                    <span className="text-[8px] font-mono opacity-60">
                      {proto === 'I2C' && '400kHZ'}
                      {proto === 'SPI' && '10MHZ'}
                      {proto === 'UART' && '115.2K'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Warnings Card */}
          <div className={`glass-panel rounded-lg p-3 border transition-all duration-300 ${isVoltageConflictResolved ? 'border-telemetry-green/30 bg-telemetry-green/5' : 'border-safety-orange/30 bg-safety-orange/5'}`}>
            <div className="flex items-center gap-2 mb-2">
              {isVoltageConflictResolved ? (
                <ShieldCheck className="w-4 h-4 text-[#00FF41]" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#FF3D00] animate-bounce" />
              )}
              <span className={`font-mono text-[11px] uppercase font-semibold ${isVoltageConflictResolved ? 'text-[#00FF41]' : 'text-[#FF3D00]'}`}>
                {isVoltageConflictResolved ? 'Health Check: Nominal' : 'Health Check: Mismatch'}
              </span>
            </div>
            
            <p className="font-mono text-[10px] text-on-surface-variant leading-relaxed">
              {isVoltageConflictResolved ? (
                "Automatic voltage compensation is online. Node STM32_MCU [3.3V] and MPU6050 are correctly matched. All levels inside constraints."
              ) : (
                "Voltage mismatch detected on STM32 VCC bus. 3.3V supply on development core connected directly to 5V inputs on MPU6050 sensor."
              )}
            </p>

            {!isVoltageConflictResolved && (
              <button 
                onClick={() => {
                  resolveVoltageConflict();
                  const fixLog: TerminalLog = {
                    id: String(Date.now()),
                    timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                    type: 'success',
                    message: `VOLTAGE MATCH RESOLVED. AUTO-COMPENSATION INLINE ON TERMINAL MCU_VCC.`
                  };
                  setLogs(prev => [fixLog, ...prev.slice(0, 15)]);
                }}
                className="w-full mt-3 py-1.5 font-mono text-[9px] uppercase text-[#FF3D00] border border-[#FF3D00]/50 rounded hover:bg-[#FF3D00]/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wrench className="w-3 h-3" />
                Fix Automatically
              </button>
            )}
          </div>
        </div>

        {/* System Stats Footer */}
        <div className="p-3 bg-surface-container-highest/20 border-t border-outline-variant/10">
          <div className="flex justify-between items-center text-[9px] text-on-surface-variant font-mono mb-1.5">
            <span className="uppercase">Avionics Ram Usage</span>
            <span className="text-white">4.2 GB / 16 GB</span>
          </div>
          <div className="h-1 bg-void/40 rounded overflow-hidden">
            <div className="h-full bg-[#00FF41] w-[26%]" />
          </div>
        </div>
      </aside>
    </div>
  );
}
