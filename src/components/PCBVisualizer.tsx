import React, { useState, useRef, useEffect } from 'react';
import { 
  Layers, 
  Eye, 
  ZoomIn, 
  ZoomOut, 
  AlertTriangle, 
  FileSpreadsheet, 
  CheckCircle,
  HelpCircle,
  Cpu,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { TerminalLog } from '../types';

interface PCBVisualizerProps {
  logs: TerminalLog[];
  setLogs: React.Dispatch<React.SetStateAction<TerminalLog[]>>;
  isGeneratingDrc: boolean;
  setIsGeneratingDrc: (val: boolean) => void;
  drcReport: string;
  setDrcReport: (val: string) => void;
}

export default function PCBVisualizer({
  logs,
  setLogs,
  isGeneratingDrc,
  setIsGeneratingDrc,
  drcReport,
  setDrcReport
}: PCBVisualizerProps) {
  // Layer Selection States (Checkbox toggles which show/hide traces color channels)
  const [layers, setLayers] = useState({
    topCopper: true,
    bottomCopper: true,
    silkScreen: true,
    solderMask: false,
    groundPlanes: true,
  });

  const [opacity, setOpacity] = useState(75);
  const [selectedNet, setSelectedNet] = useState<'SPI_MOSI' | 'VCC_3V3' | null>('SPI_MOSI');
  
  // Custom PCB view category
  const [pcbViewMode, setPcbViewMode] = useState<'2D' | 'schematic' | '3D'>('2D');

  // Mouse Coordinate state mapped to simulating board coordinates
  const [coords, setCoords] = useState({ x: 0, y: 0 });
  
  // Highlight net tooltip state
  const [hoveredNet, setHoveredNet] = useState<'SPI_MOSI' | 'VCC_3V3' | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);

  // Mouse move handler on the board SVG to compute realistic coordinates
  const handleBoardMouseMove = (e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const relativeX = e.clientX - rect.left;
    const relativeY = e.clientY - rect.top;
    
    // Scale coordinates to fit a standard 100mm x 70mm PCB template
    const mmX = Math.max(0, parseFloat(((relativeX / rect.width) * 100).toFixed(2)));
    const mmY = Math.max(0, parseFloat(((relativeY / rect.height) * 70).toFixed(2)));
    setCoords({ x: mmX, y: mmY });
  };

  const handleCreateDrcReport = async () => {
    setIsGeneratingDrc(true);
    setDrcReport("");
    
    const drcLog: TerminalLog = {
      id: String(Date.now()),
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      type: 'info',
      message: `INITIATING DESIGN RULE CHECK (DRC) PARSER ACROSS ALL CHANNELS...`
    };
    setLogs(prev => [drcLog, ...prev.slice(0, 15)]);

    try {
      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemState: {
            appSection: "PCB Visualizer DRC Audit System",
            layersState: layers,
            activeNets: ["SPI_MOSI", "VCC_3V3", "SPI_CLK"],
            violations: [
              {
                type: "CLEARANCE VIOLATION",
                netA: "VCC_3V3",
                netB: "SPI_CLK",
                measured_gap: "0.12mm",
                required_gap: "0.20mm",
                tier: "CRITICAL"
              }
            ],
            componentParameters: {
              u1_ref: "STM32F4-LQFP100",
              reg_ref: "REG_7805",
              hotspot_temperature: "68.4 C",
              max_threshold: "85 C"
            }
          },
          userMessage: "Generate a detailed DRC report including clearance solutions, copper pad heat sinking strategies for REG_7805, and suggestions to resolve the VCC_3V3 to SPI_CLK crosstalk risk."
        })
      });

      const data = await response.json();
      if (data.text) {
        setDrcReport(data.text);
        const succLog: TerminalLog = {
          id: String(Date.now()),
          timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
          type: 'success',
          message: `DRC METRICS RESOLVED BY SERVER CORE LOGIC.`
        };
        setLogs(prev => [succLog, ...prev.slice(0, 15)]);
      } else {
        throw new Error(data.error || "Missing report textual feedback.");
      }
    } catch (err: any) {
      console.error(err);
      setDrcReport(`--- DRC ANALYSIS FAILURE ---
Unable to initiate AI Co-processor. Please verify configured Gemini keys.

MOCK DATA MITIGATION PROTOCOL:
- CRITICAL CLEARANCE VIOLATION: Net 'VCC_3V3' (0.12mm) is below target spacing threshold (0.20mm) relative to 'SPI_CLK'.
- RECOMMENDATION: Reposition SPI routing trace on layer Top Copper toward ground plane shield boundary to prevent capacitive coupling and clock distortion.
- THERMAL VERIFICATION: REG_7805 regulator temperature is 68.4C. It is operating within nominal safety constraint (85C), but a thermal copper pad pour (L2) of minimum 200mm² area is recommended.`);
    } finally {
      setIsGeneratingDrc(false);
    }
  };

  return (
    <div className="flex-1 flex overflow-hidden relative" style={{ userSelect: 'none' }}>
      
      {/* Left Panel: Layers and Net Controls */}
      <aside className="w-72 bg-surface-container-low/55 backdrop-blur-md border-r border-outline-variant/20 flex flex-col shrink-0 z-15">
        <div className="p-4 border-b border-outline-variant/15">
          <h3 className="font-mono text-sm uppercase text-[#00F2FF] flex items-center gap-2 font-bold select-none">
            <Layers className="w-4 h-4 text-[#00F2FF]" />
            Layer Management
          </h3>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Checkboxes mapping layers */}
          <div className="space-y-1">
            <label className="flex items-center justify-between group cursor-pointer p-2 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-secondary shrink-0" />
                <span className="font-mono text-xs uppercase text-on-surface">Top Copper (L1)</span>
              </div>
              <input
                type="checkbox"
                checked={layers.topCopper}
                onChange={(e) => setLayers({ ...layers, topCopper: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>

            <label className="flex items-center justify-between group cursor-pointer p-2 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-[#00F2FF] shrink-0" />
                <span className="font-mono text-xs uppercase text-on-surface-variant">Bottom Copper (L2)</span>
              </div>
              <input
                type="checkbox"
                checked={layers.bottomCopper}
                onChange={(e) => setLayers({ ...layers, bottomCopper: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>

            <label className="flex items-center justify-between group cursor-pointer p-2 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-white/40 shrink-0" />
                <span className="font-mono text-xs uppercase text-on-surface-variant">Silk Screen</span>
              </div>
              <input
                type="checkbox"
                checked={layers.silkScreen}
                onChange={(e) => setLayers({ ...layers, silkScreen: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>

            <label className="flex items-center justify-between group cursor-pointer p-2 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-[#00e639] shrink-0" />
                <span className="font-mono text-xs uppercase text-on-surface-variant">Solder Mask</span>
              </div>
              <input
                type="checkbox"
                checked={layers.solderMask}
                onChange={(e) => setLayers({ ...layers, solderMask: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>

            <label className="flex items-center justify-between group cursor-pointer p-2 rounded hover:bg-surface-variant/25 transition-colors">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-outline-variant shrink-0" />
                <span className="font-mono text-xs uppercase text-on-surface-variant">Ground Planes</span>
              </div>
              <input
                type="checkbox"
                checked={layers.groundPlanes}
                onChange={(e) => setLayers({ ...layers, groundPlanes: e.target.checked })}
                className="rounded border-outline-variant bg-void text-[#00F2FF] focus:ring-0 w-3.5 h-3.5"
              />
            </label>
          </div>

          {/* Opacity Control slider */}
          <div className="pt-3 border-t border-outline-variant/10">
            <div className="flex items-center justify-between mb-1.5 font-mono text-xs">
              <span className="text-on-surface-variant">Opacity Control</span>
              <span className="text-[#00F2FF] font-semibold">{opacity}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-full accent-[#00F2FF] bg-void/50 h-1 rounded-full appearance-none cursor-pointer"
            />
          </div>

          {/* Nets Selector */}
          <div className="pt-4 border-t border-outline-variant/10 space-y-2">
            <span className="text-[10px] font-mono uppercase text-on-surface-variant/60 tracking-widest block">Recent Nets</span>
            
            <button
              onClick={() => {
                setSelectedNet('SPI_MOSI');
                const netLog: TerminalLog = {
                  id: String(Date.now()),
                  timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                  type: 'data',
                  message: `HIGHLIGHTED PATH: SPI_MOSI TRACE ANALYSIS MATRIX.`
                };
                setLogs(prev => [netLog, ...prev.slice(0, 15)]);
              }}
              className={`w-full p-2.5 rounded border text-xs font-mono flex items-center justify-between transition-all cursor-pointer ${
                selectedNet === 'SPI_MOSI'
                  ? 'border-[#00F2FF]/60 bg-[#00F2FF]/5 text-[#00F2FF]'
                  : 'border-outline-variant/10 hover:border-outline-variant'
              }`}
            >
              <span>SPI_MOSI</span>
              <Eye className="w-3.5 h-3.5 opacity-70" />
            </button>

            <button
              onClick={() => {
                setSelectedNet('VCC_3V3');
                const netLog: TerminalLog = {
                  id: String(Date.now()),
                  timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                  type: 'warning',
                  message: `HIGHLIGHTED PATH: VCC_3V3 CONSTANT POWER SUPPLY BUS.`
                };
                setLogs(prev => [netLog, ...prev.slice(0, 15)]);
              }}
              className={`w-full p-2.5 rounded border text-xs font-mono flex items-center justify-between transition-all cursor-pointer ${
                selectedNet === 'VCC_3V3'
                  ? 'border-safety-orange/40 bg-safety-orange/5 text-[#FF3D00]'
                  : 'border-outline-variant/10 hover:border-outline-variant'
              }`}
            >
              <span>VCC_3V3</span>
              <Eye className="w-3.5 h-3.5 opacity-70" />
            </button>
          </div>
        </div>
      </aside>

      {/* Center Grid CAD Area */}
      <section className="flex-1 blueprint-grid relative overflow-hidden flex flex-col h-full bg-[#0A0A0B]">
        
        {/* Custom PCB Navigation View Mode */}
        <div className="absolute top-4 left-4 z-20 flex gap-1 p-0.5 bg-surface-container-highest/60 backdrop-blur-md rounded border border-outline-variant/20">
          <button 
            onClick={() => setPcbViewMode('schematic')}
            className={`px-3 py-1 font-mono text-[9px] uppercase transition-all rounded p-0.5 cursor-pointer ${
              pcbViewMode === 'schematic' ? 'bg-[#00F2FF]/10 text-[#00F2FF]' : 'text-on-surface-variant/70 hover:text-white'
            }`}
          >
            Schematic View
          </button>
          <button 
            onClick={() => setPcbViewMode('2D')}
            className={`px-3 py-1 font-mono text-[9px] uppercase transition-all rounded p-0.5 cursor-pointer ${
              pcbViewMode === '2D' ? 'bg-[#00F2FF]/10 text-[#00F2FF]' : 'text-on-surface-variant/70 hover:text-white'
            }`}
          >
            PCB View (2D)
          </button>
          <button 
            onClick={() => setPcbViewMode('3D')}
            className={`px-3 py-1 font-mono text-[9px] uppercase transition-all rounded p-0.5 cursor-pointer ${
              pcbViewMode === '3D' ? 'bg-[#00F2FF]/10 text-[#00F2FF]' : 'text-on-surface-variant/70 hover:text-white'
            }`}
          >
            3D PCB View
          </button>
        </div>

        {/* Sync panel overlay */}
        <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2 pr-2">
          <div className="bg-surface-container-high/60 backdrop-blur-md px-3 py-1 rounded-full border border-outline-variant/30 font-mono text-[10px] text-on-surface-variant flex items-center gap-1.5 font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#00FF41] animate-pulse shrink-0"></span>
            SYNCED: MASTER CLOUD
          </div>
          <div className="flex gap-2">
            <button className="w-9 h-9 bg-void/70 hover:text-[#00F2FF] border border-outline-variant/20 flex items-center justify-center rounded transition-colors cursor-pointer">
              <ZoomIn className="w-4 h-4" />
            </button>
            <button className="w-9 h-9 bg-void/70 hover:text-[#00F2FF] border border-outline-variant/20 flex items-center justify-center rounded transition-colors cursor-pointer">
              <ZoomOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tooltip for trace hovers */}
        {selectedNet && (
          <div 
            className="absolute z-20 bg-void/90 border border-[#00F2FF] backdrop-blur-md p-3 rounded shadow-[0_0_15px_rgba(0,242,255,0.15)] pointer-events-none transition-all"
            style={{ 
              top: '75px', 
              left: '20px',
              opacity: selectedNet ? 0.95 : 0 
            }}
          >
            <div className="font-mono text-xs font-bold text-[#00F2FF] mb-1.5 uppercase">Highlighted Net: {selectedNet}</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] font-mono text-on-surface-variant">
              <span>Trace Length:</span> <span className="text-white font-semibold">42.5 mm</span>
              <span>Impedance:</span> <span className="text-white font-semibold">50.2 Ω</span>
              <span>Primary Layer:</span> <span className="text-white font-semibold">Top Copper (L1)</span>
              <span>Status:</span> <span className="text-[#00FF41]">NOMINAL</span>
            </div>
          </div>
        )}

        {/* The PCB Grid Wrapper centered */}
        <div className="flex-1 flex items-center justify-center relative p-12">
          
          <div 
            ref={canvasRef}
            onMouseMove={handleBoardMouseMove}
            className="relative w-full max-w-[620px] aspect-[16/10] bg-void/45 hover:bg-void/70 border border-outline-variant/30 rounded-xl transition-all duration-300 shadow-[0_0_24px_rgba(0,242,255,0.06)] active-panel flex items-center justify-center"
            style={{ opacity: opacity / 100 }}
          >
            {/* SVG Elements drawing trace paths */}
            <svg className="absolute inset-0 w-full h-full p-2" viewBox="0 0 600 375">
              
              {/* Pattern representing ground plane dots grid */}
              {layers.groundPlanes && (
                <>
                  <pattern id="gnd-grid" width="30" height="30" patternUnits="userSpaceOnUse">
                    <circle cx="15" cy="15" r="1.5" fill="#2A2A2E" opacity="0.45" />
                  </pattern>
                  <rect width="100%" height="100%" fill="url(#gnd-grid)" />
                </>
              )}

              {/* Silicon component chips base rectangles */}
              {layers.silkScreen && (
                <>
                  {/* MCU Box */}
                  <rect x="60" y="110" width="80" height="150" fill="#141416" stroke="#2A2A2E" strokeWidth="1.5" rx="3" />
                  <text x="100" y="95" fontFamily="JetBrains Mono" fontSize="10" fill="#b9cacb" textAnchor="middle" letterSpacing="1">MCU_U1</text>
                  
                  {/* Regulator REG_7805 */}
                  <rect x="460" y="150" width="80" height="100" fill="#141416" stroke="#2A2A2E" strokeWidth="1.5" rx="3" className="thermal-area" />
                  <text x="500" y="135" fontFamily="JetBrains Mono" fontSize="10" fill="#b9cacb" textAnchor="middle" letterSpacing="1">REG_7805</text>
                </>
              )}

              {/* Top Copper Traces */}
              {layers.topCopper && (
                <>
                  {/* Main trace representing highlight SPI_MOSI */}
                  <path 
                    d="M 140 185 L 260 185 L 290 215 L 400 215 L 430 245 L 460 245" 
                    fill="none" 
                    stroke={selectedNet === 'SPI_MOSI' ? '#00F2FF' : '#557275'}
                    strokeWidth={selectedNet === 'SPI_MOSI' ? '3.5' : '1.8'}
                    className={`transition-all ${selectedNet === 'SPI_MOSI' ? 'drop-shadow-[0_0_5px_#00F2FF]' : ''}`}
                  />
                  
                  {/* Flow pulse */}
                  <path 
                    d="M 140 185 L 260 185 L 290 215 L 400 215 L 430 245 L 460 245"
                    fill="none" 
                    stroke="#ffffff" 
                    strokeWidth="1.2" 
                    opacity="0.8"
                    className="wire-pulse animate-pulse"
                    strokeDasharray="14, 50"
                  />
                </>
              )}

              {/* Bottom Copper Traces Channel */}
              {layers.bottomCopper && (
                <>
                  <path 
                    d="M 140 150 L 220 150 L 250 180 L 410 180 L 430 200 L 460 200" 
                    fill="none" 
                    stroke={selectedNet === 'VCC_3V3' ? '#FF3D00' : '#8a4332'}
                    strokeWidth={selectedNet === 'VCC_3V3' ? '3.5' : '1.8'}
                    className={`transition-all opacity-85 ${selectedNet === 'VCC_3V3' ? 'drop-shadow-[0_0_5px_rgba(255,61,0,0.6)]' : ''}`}
                  />
                  
                  {/* Background alternative logic lines */}
                  <path d="M 140 220 L 280 220 L 310 250 L 460 250" fill="none" stroke="#2C3D3E" strokeWidth="1.5" opacity="0.6" />
                </>
              )}

              {/* Vias (Drill pins holes) */}
              <circle cx="260" cy="185" r="4.5" fill="#141416" stroke="#00F2FF" strokeWidth="2" />
              <circle cx="290" cy="215" r="4.5" fill="#141416" stroke="#00F2FF" strokeWidth="2" />
              <circle cx="430" cy="245" r="4.5" fill="#141416" stroke="#00F2FF" strokeWidth="2" />

              <circle cx="220" cy="150" r="4.5" fill="#141416" stroke="#FF3D00" strokeWidth="2" />
              <circle cx="410" cy="180" r="4.5" fill="#141416" stroke="#FF3D00" strokeWidth="2" />
            </svg>

            {/* Float Coordinates on cursor relative position inside box design */}
            <div className="absolute bottom-4 left-4 font-mono text-[9px] text-on-surface-variant/40">
              X: <span className="text-[#00F2FF] font-semibold">{coords.x.toFixed(2)}</span> mm | Y: <span className="text-[#00F2FF] font-semibold">{coords.y.toFixed(2)}</span> mm
            </div>
          </div>
        </div>
      </section>

      {/* Right Sidebar: Component Info & Heatmaps */}
      <aside className="w-80 bg-surface-container-low/55 backdrop-blur-md border-l border-outline-variant/20 z-15 flex flex-col shrink-0">
        
        {/* Properties Header */}
        <div className="p-4 border-b border-outline-variant/15 flex items-center justify-between">
          <h3 className="font-mono text-sm uppercase text-[#00F2FF] flex items-center gap-2 font-bold select-none">
            <Cpu className="w-4 h-4 text-[#00F2FF]" />
            Component Info
          </h3>
          <div className="flex items-center gap-1.5 font-mono text-[8px] text-on-surface-variant/70 border border-outline-variant/15 p-1 rounded">
            <span>EXPLODED VIEW:</span>
            <span className="text-[#00F2FF]">OFF</span>
          </div>
        </div>

        {/* Info Modules nested */}
        <div className="flex-1 p-4 overflow-y-auto space-y-5">
          
          {/* Reference Designator and Placed coordinates */}
          <div className="space-y-2">
            <div className="flex flex-col">
              <span className="text-[10px] font-mono uppercase text-on-surface-variant/60">Reference Designator</span>
              <span className="text-sm font-mono font-bold text-white tracking-wide">U1: STM32F4-LQFP100</span>
            </div>
            
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="flex flex-col">
                <span className="text-[9px] font-mono text-on-surface-variant/50 uppercase">Assembly State</span>
                <span className="text-[10px] font-mono font-bold text-[#00FF41] flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-[#00FF41]" /> PLACED
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-mono text-on-surface-variant/50 uppercase">Drill Package</span>
                <span className="text-[10px] font-mono text-white/95">LQFP-100</span>
              </div>
            </div>
          </div>

          {/* Thermal regulator simulation mapping */}
          <div className="pt-4 border-t border-outline-variant/10 space-y-2">
            <h4 className="font-mono text-xs uppercase text-on-surface-variant/90 font-bold">Thermal Map: REG_7805</h4>
            
            {/* The heat footprint representation */}
            <div className="relative w-full aspect-video rounded-lg border border-outline-variant/20 overflow-hidden thermal-map flex items-center justify-center">
              <div className="absolute top-2 left-2 flex items-center gap-1 p-1 bg-void/50 border border-outline-variant/15 rounded text-[8px] font-mono text-white/80">
                <span className="w-1.5 h-1.5 bg-safety-orange rounded-full animate-ping" />
                <span>HOTSPOT CORRELATION</span>
              </div>
              
              {/* Glowing active wireframe on heat area center */}
              <div className="w-16 h-11 border border-white/20 hover:border-[#00F2FF]/60 rounded flex flex-col items-center justify-center bg-[#FF3D00]/10 cursor-pointer backdrop-blur-sm shadow-[0_0_12px_rgba(255,61,0,0.3)]">
                <span className="text-[8px] font-mono text-white/90 font-bold">HOTSPOT</span>
                <span className="text-[9px] font-mono text-safety-orange font-bold">68.4°C</span>
              </div>

              <div className="absolute bottom-2 right-2 text-[9px] font-mono bg-void/70 border border-outline-variant/15 text-[#FF3D00] px-1.5 py-0.5 rounded font-bold">
                MAX T: 68.4°C
              </div>
            </div>

            <div className="flex justify-between font-mono text-[9px] text-on-surface-variant/80 pt-1">
              <span>Ambient Temp: 24.2°C</span>
              <span>Thermostat Cap: 85.0°C</span>
            </div>
            
            {/* Dynamic gauge */}
            <div className="h-1.5 bg-void/60 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-yellow-500 to-[#FF3D00] rounded-full" style={{ width: '80%' }} />
            </div>
          </div>

          {/* Alert clearances lists */}
          <div className="pt-4 border-t border-outline-variant/10 space-y-2">
            <h4 className="font-mono text-xs uppercase text-on-surface-variant font-bold text-[10px]">Critical Clearance Alert</h4>
            
            <div className="p-2.5 rounded border border-safety-orange/20 bg-safety-orange/5 flex gap-3">
              <AlertTriangle className="w-4 h-4 text-safety-orange shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-mono font-bold text-safety-orange">CLEARANCE VIOLATION</div>
                <div className="text-[9.5px] font-mono text-on-surface-variant/90 leading-relaxed mt-0.5">
                  Net 'VCC_3V3' path is too close to 'SPI_CLK' node (Measured: 0.12mm &lt; Constraint: 0.20mm)
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic DRC Report generator modal / field */}
        <div className="p-3 border-t border-outline-variant/15 bg-void/30 flex flex-col gap-2">
          {drcReport ? (
            <div className="bg-void/85 border border-outline-variant/30 rounded p-2.5 max-h-48 overflow-y-auto font-mono text-[10px] space-y-2 text-on-surface">
              <div className="py-1 border-b border-outline-variant/20 flex justify-between items-center text-[#00F2FF] font-bold">
                <span>DRC EVALUATION SYSTEM REPORT</span>
                <button 
                  onClick={() => setDrcReport("")}
                  className="text-[9px] uppercase cursor-pointer text-on-surface-variant hover:text-white"
                >
                  Clear
                </button>
              </div>
              <p className="whitespace-pre-line leading-relaxed">{drcReport}</p>
            </div>
          ) : null}

          <button 
            disabled={isGeneratingDrc}
            onClick={handleCreateDrcReport}
            className="w-full py-2 bg-[#00F2FF]/10 text-[#00F2FF] border border-[#00F2FF]/40 hover:bg-[#00F2FF]/20 cursor-pointer text-xs font-mono font-bold uppercase flex items-center justify-center gap-1.5 tracking-wider transition-all disabled:opacity-50"
          >
            {isGeneratingDrc ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Analyzing Layout Core...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Generate DRC Report
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
}
