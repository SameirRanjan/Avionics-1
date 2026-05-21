export type ActiveTab = 'wiring' | 'pcb' | 'oscilloscope' | 'mission' | 'ai-diagnose';

export interface TerminalLog {
  id: string;
  timestamp: string;
  type: 'info' | 'data' | 'warning' | 'error' | 'success';
  message: string;
}

export interface ComponentItem {
  id: string;
  name: string;
  title: string;
  description: string;
  icon: string;
  bgImage?: string;
}

export interface NodePin {
  id: string;
  name: string;
  title: string;
  type: 'power' | 'ground' | 'sda' | 'scl';
  voltage: number;
}

// State representing the active configuration of items draggable on our SVG canvas
export interface CanvasComponent {
  id: string;
  name: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  pins: NodePin[];
}

export interface SchematicTrace {
  id: string;
  name: string;
  path: string;
  length: string;
  impedance: string;
  layer: string;
}

export interface PacketInspectorItem {
  id: string;
  header: string;
  type: string;
  altitude: number;
  imuX: number;
  rssi: string;
  crc: 'OK' | 'ERR';
}
