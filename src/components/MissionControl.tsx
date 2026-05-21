import React, { useState, useEffect, useRef } from 'react';
import { 
  Rocket, 
  Wifi, 
  Vibrate, 
  Play, 
  Compass, 
  Map, 
  Table, 
  Sparkles,
  Terminal,
  ShieldCheck,
  AlertOctagon,
  RefreshCw
} from 'lucide-react';
import { TerminalLog, PacketInspectorItem } from '../types';

interface MissionControlProps {
  logs: TerminalLog[];
  setLogs: React.Dispatch<React.SetStateAction<TerminalLog[]>>;
}

export default function MissionControl({
  logs,
  setLogs
}: MissionControlProps) {
  // Mission States
  const [missionStatus, setMissionStatus] = useState<'nominal' | 'igniting' | 'ascent' | 'aborted'>('nominal');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [altitude, setAltitude] = useState(14204.2);
  const [velocity, setVelocity] = useState(1420.1);
  const [coreThermal, setCoreThermal] = useState(342);
  const [rxSpeed, setRxSpeed] = useState(42.1);
  
  // Custom Command Line Input for the internal Serial Monitor inside this screen
  const [cliInput, setCliInput] = useState("");

  // Live Packet Inspector lists that receives random updates
  const [packets, setPackets] = useState<PacketInspectorItem[]>([
    { id: '1', header: '0xAF2E', type: 'TLM_A', altitude: 14204.2, imuX: 0.02, rssi: '-92dBm', crc: 'OK' },
    { id: '2', header: '0xAF2F', type: 'TLM_A', altitude: 14210.5, imuX: 0.03, rssi: '-93dBm', crc: 'OK' },
    { id: '3', header: '0xAF30', type: 'CMD_ACK', altitude: 14215.1, imuX: 0.01, rssi: '-91dBm', crc: 'OK' }
  ]);

  // Telemetry chart trace history
  const [chartHistory, setChartHistory] = useState<number[]>(Array.from({ length: 15 }, () => 14200));

  // T-PLUS timers
  const [tPlusSeconds, setTPlusSeconds] = useState(252); // Mapped to 04:12

  // Periodic interval updating statistics and appending packets live
  useEffect(() => {
    const timer = setInterval(() => {
      // Increment T-PLUS clock
      setTPlusSeconds(prev => prev + 1);

      // Fluctuating network RX speed
      setRxSpeed(prev => {
        const delta = (Math.random() - 0.5) * 4;
        return parseFloat(Math.max(10, Math.min(80, prev + delta)).toFixed(1));
      });

      // Handle climbing state if igniting/ascent
      if (missionStatus === 'ascent') {
        setAltitude(prev => parseFloat((prev + (5 + Math.random() * 10)).toFixed(1)));
        setVelocity(prev => parseFloat((prev + (2 + Math.random() * 5)).toFixed(1)));
        setCoreThermal(prev => Math.min(520, prev + 1));

        // Shift chart history
        setChartHistory(prev => [...prev.slice(1), altitude]);
      } else if (missionStatus === 'nominal') {
        // Flat fluctuations
        setAltitude(prev => parseFloat((prev + (Math.random() - 0.5)).toFixed(1)));
        setVelocity(prev => parseFloat((prev + (Math.random() - 0.5)).toFixed(1)));
        setCoreThermal(prev => {
          const delta = Math.round(Math.random() - 0.5);
          return Math.max(300, Math.min(350, prev + delta));
        });
        setChartHistory(prev => [...prev.slice(1), altitude]);
      } else if (missionStatus === 'aborted') {
        setAltitude(prev => Math.max(0, parseFloat((prev - 50).toFixed(1))));
        setVelocity(prev => Math.max(0, parseFloat((prev - 80).toFixed(1))));
        setCoreThermal(prev => Math.max(25, prev - 15));
        setChartHistory(prev => [...prev.slice(1), altitude]);
      }

      // Randomly spawn a telemetry packet
      if (Math.random() > 0.45) {
        const headersList = ['0xAF31', '0xAF32', '0xAF33', '0xAF34', '0xAF35'];
        const typesList = ['TLM_A', 'TLM_B', 'CMD_ACK', 'RCS_STAB'];
        const randomHeader = headersList[Math.floor(Math.random() * headersList.length)];
        const randomType = typesList[Math.floor(Math.random() * typesList.length)];
        
        const newPacket: PacketInspectorItem = {
          id: String(Date.now()),
          header: randomHeader,
          type: randomType,
          altitude: parseFloat(altitude.toFixed(1)),
          imuX: parseFloat(((Math.random() - 0.5) * 0.1).toFixed(3)),
          rssi: `-${85 + Math.round(Math.random() * 10)}dBm`,
          crc: 'OK'
        };

        setPackets(prev => [newPacket, ...prev.slice(0, 5)]);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [missionStatus, altitude]);

  // Handle count-down logic
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      setMissionStatus('ascent');
      
      const fireLog: TerminalLog = {
        id: String(Date.now()),
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        type: 'success',
        message: `IGNITION CRITERIA MET. BOOSTER CLUSTERS COMMENCING THRUST STAGE AND DOCK DETACHMENT.`
      };
      setLogs(prev => [fireLog, ...prev.slice(0, 15)]);
      return;
    }

    const counter = setTimeout(() => {
      setCountdown(prev => (prev !== null ? prev - 1 : null));
      const countLog: TerminalLog = {
        id: String(Date.now() + countdown),
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        type: 'warning',
        message: `LAUNCH CODES ARMED. COUNTDOWN SEQUENCING T-MINUS: [${countdown}] SECONDS.`
      };
      setLogs(prev => [countLog, ...prev.slice(0, 15)]);
    }, 1000);

    return () => clearTimeout(counter);
  }, [countdown]);

  // Formatter for T-PLUS clock
  const getFormattedPlusTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `T-PLUS ${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Trigger CLI actions entered inside Serial Monitor
  const handleCliSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliInput.trim()) return;

    const command = cliInput.trim().toLowerCase();
    let replyMsg = "";
    let replyType: 'info' | 'success' | 'warning' | 'error' = 'info';

    if (command === 'help') {
      replyMsg = "AVAILABLE PROTOCOLS: [STATUS] [STABILIZE] [VENT] [GPS_LOCK] [CLEAR]";
    } else if (command === 'status') {
      replyMsg = `TELEMETRY STATUS NOMINAL. ALTITUDE: ${altitude}M. VELOCITY: ${velocity}M/S. TERM: ${coreThermal}C.`;
      replyType = 'success';
    } else if (command === 'stabilize') {
      replyMsg = "RCS COMMAND SENT: PITCH CORRECTION SEQUENCE COMPLETED. GYRO DRIFT ADJUSTED.";
      replyType = 'success';
    } else if (command === 'vent') {
      setCoreThermal(prev => Math.max(100, prev - 80));
      replyMsg = "OVERPRESSURE DE-GAS VALVE ACTUATED. VENTING THRUST SYSTEM PRESSURES.";
      replyType = 'warning';
    } else if (command === 'gps_lock') {
      replyMsg = "GPS COORDINATE STYLUS ACQUIRED CO-PLANAR CARRIER CHANNELS: 28.3922, -80.6077.";
      replyType = 'info';
    } else if (command === 'clear') {
      setLogs([]);
      setCliInput("");
      return;
    } else {
      replyMsg = `UNRECOGNIZED CONOP COMMAND: [${command}]. SUBMIT 'HELP' FOR AVIONICS COMMAND LISTS.`;
      replyType = 'error';
    }

    // Append CLI commands and systems logs
    const userLog: TerminalLog = {
      id: String(Date.now()),
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      type: 'data',
      message: `ENGINEER CONSOLE COMMAND: > ${cliInput}`
    };

    const sysLog: TerminalLog = {
      id: String(Date.now() + 1),
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      type: replyType,
      message: replyMsg
    };

    setLogs(prev => [sysLog, userLog, ...prev.slice(0, 15)]);
    setCliInput("");
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden relative max-h-full" style={{ userSelect: 'none' }}>
      
      {/* Top Banner statistics panel */}
      <div className="h-12 border-b border-outline-variant/15 flex items-center justify-between px-6 bg-void/70 shrink-0 select-none">
        
        {/* Left indicators */}
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <span className="text-[9px] text-on-surface-variant/50 font-mono leading-none font-bold uppercase">Mission Status</span>
            <span className={`font-mono font-bold text-xs uppercase leading-none mt-1 ${
              missionStatus === 'ascent' ? 'text-[#00F2FF] animate-pulse' :
              missionStatus === 'aborted' ? 'text-safety-orange' : 'text-[#00FF41]'
            }`}>
              {missionStatus === 'nominal' && 'NOMINAL (READY)'}
              {missionStatus === 'igniting' && 'IGNITING SEQUENCE ACTIVE'}
              {missionStatus === 'ascent' && 'ACTIVE ATMOSPHERE ASCENT'}
              {missionStatus === 'aborted' && 'MISSION ABORTED (SHUTDOWN)'}
            </span>
          </div>
          <div className="h-5 w-[1px] bg-outline-variant/30" />
          <div className="flex flex-col">
            <span className="text-[9px] text-on-surface-variant/50 font-mono leading-none font-bold uppercase">CONOP Clock</span>
            <span className="font-mono text-white/90 text-xs mt-1 font-bold">{getFormattedPlusTime(tPlusSeconds)}</span>
          </div>
        </div>

        {/* Dynamic Warning labels */}
        <div className="flex items-center gap-4">
          <div className="flex gap-2 font-mono text-[10px]">
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-[#00e639]/30 text-[#00e639]">
              <Wifi className="w-3 h-3 text-[#00e639]" />
              <span>RX: {rxSpeed} KB/S</span>
            </div>
            
            <div className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded border transition-colors ${
              missionStatus === 'aborted'
                ? 'border-safety-orange/40 bg-safety-orange/10 text-[#FF3D00] animate-pulse'
                : 'border-[#FF3D00]/30 text-safety-orange/80'
            }`}>
              <Vibrate className="w-3 h-3" />
              <span>VIB: {missionStatus === 'ascent' ? 'WARN ACTIVE' : 'NOMINAL'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main split viewport layout */}
      <div className="flex-1 grid grid-cols-12 gap-4 p-4 min-h-0 overflow-y-auto pb-10">
        
        {/* Left Side: Rocket HUD Space */}
        <div className="col-span-12 lg:col-span-7 glass-panel rounded p-3 flex flex-col relative overflow-hidden min-h-[360px] bg-void/25">
          <div className="absolute top-3 left-3 z-10 font-mono text-[9px] font-bold">
            <span className="bg-[#00F2FF]/15 border border-[#00F2FF]/20 text-[#00F2FF] px-2.5 py-0.5 rounded">
              {missionStatus === 'ascent' ? 'ATTITUDE_STABILIZATION: CRITICAL THRUST' : 'ATTITUDE_STABILIZATION: ACTIVE STANDBY'}
            </span>
          </div>

          {/* Rocket schematic HUD art */}
          <div className="flex-1 flex items-center justify-center relative my-4">
            <div className="relative h-[250px] w-full flex items-center justify-center">
              {/* Rocket hotlink submitted by user */}
              <img 
                className={`object-contain max-h-full transition-all duration-700 select-none ${
                  missionStatus === 'ascent' ? 'scale-[1.03] opacity-90 drop-shadow-[0_0_15px_#00F2FF]' : 'opacity-60'
                }`}
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuC-1RtGBletCxYslvG1MGgVj_oYVaD_3WLkaU-u5iQH5banYTaeTxW6qCycLLTI4ftmcB5XbumGA_HYVKHnoLy7YwD873JMaJNYH2KMSVQpyH1NMXrfe-mNqBtikBlNfKXG-IBMLfQiV7M6tHBdlK7UPTNRhqpKcCB0Tt7N_rJUHgwy_3axopm1tMw1SVofBcI30L_CF3xRX43ICM0X77a5e3jQOhggonxKYIPnY1_0quJmFgDz8M-8vLVdxKwEKZOGbO0LNSBuY1QS" 
                alt="3D aerospace rocket graphics"
              />
              
              {/* Animated HUD vector overlays */}
              <div className="absolute inset-0 border border-[#00F2FF]/10 pointer-events-none rounded" />
              <div className="absolute bottom-8 right-6 font-mono text-[9px] text-[#00F2FF] text-right font-bold tracking-widest leading-relaxed">
                <p>GYRO STAT: LOCKED</p>
                <p className={missionStatus === 'ascent' ? 'text-[#00FF41]' : ''}>THRUSTER CAP: {missionStatus === 'nominal' ? 'READY' : missionStatus === 'ascent' ? '100% ASCENT' : 'SYSTEM VENT'}</p>
              </div>

              {/* Pitch overlay line */}
              <div className="absolute left-6 top-1/2 w-28 h-[1px] bg-[#00F2FF]/20 flex items-center justify-end pr-1.5 pointer-events-none">
                <span className="font-mono text-[8px] text-[#00F2FF]/60 uppercase">0° Pitch Level</span>
              </div>
            </div>
          </div>

          {/* Active Launch controls footer */}
          <div className="flex justify-center gap-3 pt-2 border-t border-outline-variant/10">
            {missionStatus === 'nominal' && (
              <button 
                onClick={() => {
                  setCountdown(5);
                  setMissionStatus('igniting');
                  
                  const ignLog: TerminalLog = {
                    id: String(Date.now()),
                    timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                    type: 'warning',
                    message: `ARMING ENGINE CIRCUITS. COPPERS LIQUID OXYGEN VALVES OPENING FOR IGNITION SEQUENCE.`
                  };
                  setLogs(prev => [ignLog, ...prev.slice(0, 15)]);
                }}
                className="px-6 py-2 bg-[#00FF41]/10 text-[#00FF41] border border-[#00FF41]/40 hover:bg-[#00FF41]/20 rounded font-mono text-xs uppercase cursor-pointer duration-150 active:scale-95 flex items-center gap-2 font-bold select-none"
              >
                <Play className="w-4 h-4 text-[#00FF41]" />
                Ignition Sequence
              </button>
            )}

            {missionStatus === 'ascent' && (
              <div className="flex items-center gap-1.5 p-2 bg-[#00FF41]/10 rounded border border-[#00FF41]/20 font-mono text-xs text-[#00FF41]">
                <ShieldCheck className="w-4 h-4" /> ASCENT ENGINE NOMINAL. ALT CLIMB ACTIVE
              </div>
            )}

            {(missionStatus === 'igniting' || missionStatus === 'ascent') && (
              <button 
                onClick={() => {
                  setCountdown(null);
                  setMissionStatus('aborted');
                  
                  const abLog: TerminalLog = {
                    id: String(Date.now()),
                    timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                    type: 'error',
                    message: `!!! CRITICAL OVERRIDE: ABORT FLIGHT COMMAND ISSUED FROM PRIMARY DECK !!!`
                  };
                  setLogs(prev => [abLog, ...prev.slice(0, 15)]);
                }}
                className="px-6 py-2 bg-[#FF3D00]/10 text-[#FF3D00] border border-[#FF3D00]/40 hover:bg-[#FF3D00]/20 rounded font-mono text-xs uppercase cursor-pointer duration-150 active:scale-95 flex items-center gap-2 font-bold select-none"
              >
                <AlertOctagon className="w-4 h-4 text-[#FF3D00]" />
                Abort Mission
              </button>
            )}

            {missionStatus === 'aborted' && (
              <button 
                onClick={() => {
                  setAltitude(14204.2);
                  setVelocity(1420.1);
                  setCoreThermal(342);
                  setMissionStatus('nominal');
                  
                  const reLog: TerminalLog = {
                    id: String(Date.now()),
                    timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
                    type: 'success',
                    message: `RE-ARMING TELEMETRY BUS CONFLICT CHECKS. BOOSTER STATUS RESTORED TO STANDBY.`
                  };
                  setLogs(prev => [reLog, ...prev.slice(0, 15)]);
                }}
                className="px-6 py-2 bg-white/5 hover:bg-white/10 text-white rounded font-mono text-xs uppercase cursor-pointer flex items-center gap-2 border border-outline-variant/30 font-bold"
              >
                <RefreshCw className="w-4 h-4 text-white" />
                Reset Systems
              </button>
            )}
          </div>
        </div>

        {/* Right Side: Charts, core thermal, flight gps tracking map */}
        <div className="col-span-12 lg:col-span-5 space-y-4">
          
          {/* Dynamic chart indicators */}
          <div className="glass-panel rounded p-3 flex flex-col h-40 bg-void/25">
            <div className="flex justify-between items-center mb-1 select-none">
              <span className="font-mono text-xs font-bold text-[#00F2FF]">Telemetry Altitude Graph</span>
              <span className="text-[10px] text-on-surface-variant font-mono">Auto-Scale On</span>
            </div>

            {/* SVG plotting chart history */}
            <div className="flex-1 bg-void/40 relative overflow-hidden border border-outline-variant/10 rounded mt-2">
              <svg className="w-full h-full p-2" viewBox="0 0 100 100" preserveAspectRatio="none">
                {/* SVG Polyline representing telemetry points mapping */}
                <polyline
                  fill="none"
                  stroke="#00F2FF"
                  strokeWidth="3"
                  points={chartHistory.map((altitude, idx) => {
                    const mappedX = (idx / 14) * 100;
                    // Max altitude is around 14500 inside simulation, map properly
                    const mappedY = 100 - ((altitude - 14100) / 400) * 100;
                    return `${mappedX},${Math.max(5, Math.min(95, mappedY))}`;
                  }).join(' ')}
                />
              </svg>
            </div>

            <div className="flex justify-between font-mono text-xs text-[#00F2FF] pt-2 border-t border-outline-variant/5">
              <span>Altitude: {altitude.toLocaleString()} M</span>
              <span>Velocity: {velocity.toLocaleString()} M/S</span>
            </div>
          </div>

          {/* Thermals Progress Section */}
          <div className="glass-panel rounded p-3 flex flex-col justify-between h-36 bg-void/25 select-none">
            <div className="flex justify-between items-center">
              <span className="font-mono text-xs font-bold text-on-surface-variant uppercase">Core Engine Thermals</span>
              <span className="font-mono text-[9px] text-on-surface-variant/55">SENSOR_NODE_04</span>
            </div>

            <div className="flex items-center gap-4 mt-2">
              <div className="flex-1 h-3.5 bg-void/70 rounded-full overflow-hidden border border-outline-variant/20">
                <div 
                  className={`h-full transition-all duration-300 rounded-full ${
                    coreThermal > 450 ? 'bg-[#FF3D00] shadow-[0_0_8px_#FF3D00]' : 'bg-[#00FF41] shadow-[0_0_6px_#00FF41]'
                  }`} 
                  style={{ width: `${Math.min(100, (coreThermal / 600) * 100)}%` }} 
                />
              </div>
              <span className={`font-mono text-xs font-bold shrink-0 ${coreThermal > 450 ? 'text-[#FF3D00]' : 'text-[#00FF41]'}`}>
                {coreThermal}°C
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-3">
              <div className="p-1.5 rounded border border-outline-variant/10 text-center bg-void/20">
                <div className="text-[9px] font-mono uppercase text-on-surface-variant/40">Engine 1 Cluster</div>
                <div className="text-[10px] font-mono font-semibold text-[#00FF41]">NOMINAL</div>
              </div>
              <div className="p-1.5 rounded border border-outline-variant/10 text-center bg-void/20">
                <div className="text-[10px] font-mono uppercase text-on-surface-variant/40">Engine 2 Cluster</div>
                <div className="text-[10px] font-mono font-semibold text-[#00FF41]">NOMINAL</div>
              </div>
            </div>
          </div>

          {/* Map Section */}
          <div className="glass-panel rounded pr-3 p-3 h-28 flex gap-4 bg-void/25">
            <div className="w-24 bg-[#141416] border border-outline-variant/25 rounded relative overflow-hidden select-none shrink-0 flex items-center justify-center">
              <Map className="w-10 h-10 text-on-surface-variant/10 shrink-0" />
              <div className="absolute inset-0 bg-gradient-to-br from-[#00F2FF]/10 to-[#FF3D00]/10" />
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between font-mono">
              <div className="text-xs font-bold text-[#00F2FF] flex items-center gap-1.5 uppercase select-none">
                <Compass className="w-3.5 h-3.5 text-[#00F2FF]" /> Flight GPS Tracker
              </div>
              
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[9.5px] mt-1 pr-1">
                <div className="flex justify-between"><span className="text-on-surface-variant/60">LAT</span><span className="font-bold text-white">28.3922</span></div>
                <div className="flex justify-between"><span className="text-on-surface-variant/60">LNG</span><span className="font-bold text-white">-80.6077</span></div>
                <div className="flex justify-between"><span className="text-on-surface-variant/60">APO</span><span className="font-bold text-white">45.2 KM</span></div>
                <div className="flex justify-between"><span className="text-on-surface-variant/60">ETA</span><span className="font-bold text-[#00F2FF]">04:12</span></div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Console Shell - Input Command line for local Serial Monitor */}
        <div className="col-span-12 lg:col-span-6 h-56 glass-panel rounded p-3 flex flex-col font-mono bg-[#0E0E0F]">
          <div className="flex justify-between items-center pb-1 border-b border-outline-variant/15 mb-2 select-none">
            <div className="flex items-center gap-2 text-xs font-bold text-[#00F2FF]">
              <Terminal className="w-3.5 h-3.5" />
              <span>Serial Monitor</span>
            </div>
            <div className="text-[8px] text-on-surface-variant font-bold uppercase">LOGGING ENGINE OUT</div>
          </div>

          {/* Log terminal */}
          <div className="flex-1 overflow-y-auto text-[11px] leading-relaxed text-on-surface-variant space-y-1 pr-1 select-text">
            {logs.slice().reverse().map((log, idx) => {
              let tagColor = 'text-white';
              if (log.type === 'error' || log.type === 'warning') tagColor = 'text-safety-orange';
              if (log.type === 'success') tagColor = 'text-[#00FF41]';

              return (
                <p key={idx}>
                  <span className="text-on-surface-variant/40">[{log.timestamp}]</span>
                  <span className={`ml-1.5 ${tagColor}`}>{log.message}</span>
                </p>
              );
            })}
          </div>

          {/* Form console input */}
          <form onSubmit={handleCliSubmit} className="mt-2.5 pt-2 border-t border-outline-variant/10 flex items-center gap-2">
            <span className="text-[#00F2FF] shrink-0 font-bold">&gt;</span>
            <input 
              type="text"
              value={cliInput}
              onChange={(e) => setCliInput(e.target.value)}
              placeholder="Enter command (e.g., help, status, stabilize, vent)..."
              className="flex-1 bg-transparent border-none text-[11px] text-white focus:outline-none focus:ring-0 select-text outline-none"
            />
          </form>
        </div>

        {/* Bottom Right: LoRa Packet Inspector Table list */}
        <div className="col-span-12 lg:col-span-6 h-56 glass-panel rounded p-3 flex flex-col bg-[#0E0E0F]">
          <div className="flex justify-between items-center pb-1 border-b border-outline-variant/15 mb-2 select-none">
            <div className="flex items-center gap-2 text-xs font-bold text-[#00F2FF]">
              <Table className="w-3.5 h-3.5" />
              <span>Packet Inspector</span>
            </div>
            <span className="text-[9px] text-[#00F2FF] font-semibold border border-[#00F2FF]/20 px-1.5 rounded bg-[#00F2FF]/5">LORA_SECURE_V4</span>
          </div>

          <div className="flex-1 overflow-auto">
            <table className="w-full text-left text-[10px] font-mono border-collapse">
              <thead>
                <tr className="bg-void text-on-surface-variant border-b border-outline-variant/10 select-none uppercase">
                  <th className="p-2 text-[9px] font-bold">Header</th>
                  <th className="p-2 text-[9px] font-bold">Type</th>
                  <th className="p-2 text-[9px] font-bold">Altitude</th>
                  <th className="p-2 text-[9px] font-bold">IMU_X</th>
                  <th className="p-2 text-[9px] font-bold">RSSI</th>
                  <th className="p-2 text-[9px] font-bold text-center">CRC</th>
                </tr>
              </thead>
              <tbody>
                {packets.map((packet) => (
                  <tr key={packet.id} className="border-b border-outline-variant/5 bg-surface-container-high/5 hover:bg-[#00F2FF]/5 transition-colors">
                    <td className="p-2 font-bold text-white">{packet.header}</td>
                    <td className="p-2 text-on-surface-variant/80">{packet.type}</td>
                    <td className="p-2 text-[#00F2FF] font-semibold">{packet.altitude.toLocaleString()}m</td>
                    <td className="p-2 font-semibold">{(packet.imuX > 0 ? '+' : '') + packet.imuX}</td>
                    <td className="p-2 text-[#00FF41]">{packet.rssi}</td>
                    <td className="p-2 text-center text-[#00FF41] font-bold">OK</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
