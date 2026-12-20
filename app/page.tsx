'use client'

import { useMemo, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { Activity, Cable, Check, ChevronDown, CircleHelp, Command, Cpu, EthernetPort, Eye, FolderOpen, Laptop, Layers3, Maximize2, MoreHorizontal, Network, Plus, Router, Search, Settings2, ShieldCheck, Terminal, Trash2, X } from 'lucide-react'

type DeviceKind = 'Router' | 'Switch' | 'PC' | 'Server'
type Device = { id: number; kind: DeviceKind; name: string; model: string; x: number; y: number; status: 'On' | 'Off'; hostname: string }
type Link = { id: number; a: number; b: number }

const deviceInfo: Record<DeviceKind, { model: string; color: string }> = {
  Router: { model: 'ISR 4321', color: 'router' },
  Switch: { model: 'Catalyst 2960', color: 'switch' },
  PC: { model: 'Generic PC', color: 'pc' },
  Server: { model: 'Server-PT', color: 'server' },
}
const initialDevices: Device[] = [
  { id: 1, kind: 'Router', name: 'Router0', model: 'ISR 4321', x: 48, y: 31, status: 'On', hostname: 'Router0' },
  { id: 2, kind: 'Switch', name: 'Switch0', model: 'Catalyst 2960', x: 48, y: 66, status: 'On', hostname: 'Switch0' },
  { id: 3, kind: 'PC', name: 'PC0', model: 'Generic PC', x: 19, y: 82, status: 'On', hostname: 'PC0' },
  { id: 4, kind: 'PC', name: 'PC1', model: 'Generic PC', x: 78, y: 82, status: 'On', hostname: 'PC1' },
]

function DeviceGlyph({ kind, size = 26 }: { kind: DeviceKind; size?: number }) {
  const props = { size, strokeWidth: 1.7 }
  if (kind === 'Router') return <Router {...props} />
  if (kind === 'Switch') return <Network {...props} />
  if (kind === 'Server') return <Cpu {...props} />
  return <Laptop {...props} />
}

export default function Page() {
  const [devices, setDevices] = useState(initialDevices)
  const [links, setLinks] = useState<Link[]>([{ id: 1, a: 1, b: 2 }, { id: 2, a: 2, b: 3 }, { id: 3, a: 2, b: 4 }])
  const [selectedId, setSelectedId] = useState<number | null>(1)
  const [tool, setTool] = useState<'select' | 'cable'>('select')
  const [cableStart, setCableStart] = useState<number | null>(null)
  const [consoleId, setConsoleId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [command, setCommand] = useState('')
  const [commandLog, setCommandLog] = useState<string[]>(['Cisco IOS Software, Version 15.2', 'Copyright (c) 1986-2026 Cisco Systems', 'Type "help" for available sandbox commands.', '', 'Router0>'])
  const [sidebarTab, setSidebarTab] = useState<'Devices' | 'Connections'>('Devices')
  const [notice, setNotice] = useState('')
  const canvasRef = useRef<HTMLDivElement>(null)
  const dragOffset = useRef({ x: 0, y: 0 })
  const selected = devices.find((device) => device.id === selectedId) ?? null
  const activeConsole = devices.find((device) => device.id === consoleId) ?? null
  const filteredKinds = (Object.keys(deviceInfo) as DeviceKind[]).filter((kind) => `${kind} ${deviceInfo[kind].model}`.toLowerCase().includes(search.toLowerCase()))
  const selectedLinks = useMemo(() => links.filter((link) => link.a === selectedId || link.b === selectedId), [links, selectedId])

  function addDevice(kind: DeviceKind) {
    const id = Date.now()
    const count = devices.filter((item) => item.kind === kind).length
    const name = `${kind === 'PC' ? 'PC' : kind}${count}`
    setDevices((current) => [...current, { id, kind, name, model: deviceInfo[kind].model, x: 25 + (current.length * 17) % 55, y: 25 + (current.length * 21) % 55, status: 'On', hostname: name }])
    setSelectedId(id)
    setNotice(`${name} added to topology`)
    window.setTimeout(() => setNotice(''), 2200)
  }

  function removeDevice(id: number) {
    const name = devices.find((device) => device.id === id)?.name
    setDevices((current) => current.filter((device) => device.id !== id))
    setLinks((current) => current.filter((link) => link.a !== id && link.b !== id))
    setSelectedId(null)
    if (consoleId === id) setConsoleId(null)
    setNotice(`${name ?? 'Device'} removed`)
    window.setTimeout(() => setNotice(''), 2200)
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>, id: number) {
    if (tool === 'cable') {
      if (cableStart === null) {
        setCableStart(id)
        setNotice('Select another device to complete the cable')
        return
      }
      if (cableStart !== id && !links.some((link) => (link.a === cableStart && link.b === id) || (link.b === cableStart && link.a === id))) {
        setLinks((current) => [...current, { id: Date.now(), a: cableStart, b: id }])
        setNotice('Cable connected')
      }
      setCableStart(null)
      window.setTimeout(() => setNotice(''), 2200)
      return
    }
    setSelectedId(id)
    const bounds = canvasRef.current?.getBoundingClientRect()
    if (!bounds) return
    const node = devices.find((item) => item.id === id)
    if (!node) return
    dragOffset.current = { x: event.clientX - bounds.left - (node.x / 100) * bounds.width, y: event.clientY - bounds.top - (node.y / 100) * bounds.height }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>, id: number) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || tool === 'cable') return
    const bounds = canvasRef.current?.getBoundingClientRect()
    if (!bounds) return
    const x = Math.max(6, Math.min(94, ((event.clientX - bounds.left - dragOffset.current.x) / bounds.width) * 100))
    const y = Math.max(9, Math.min(91, ((event.clientY - bounds.top - dragOffset.current.y) / bounds.height) * 100))
    setDevices((current) => current.map((item) => item.id === id ? { ...item, x, y } : item))
  }

  function runCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!command.trim() || !activeConsole) return
    const input = command.trim()
    const deviceName = activeConsole.hostname
    const parts = input.toLowerCase().split(/\s+/)
    let response: string[]
    if (input === 'help' || input === '?') response = ['Available: enable, configure terminal, hostname <name>, show ip interface brief,', 'show running-config, interface <name>, ip address <ip> <mask>, no shutdown, exit, clear']
    else if (parts[0] === 'enable') response = []
    else if (parts[0] === 'hostname' && parts[1]) {
      setDevices((current) => current.map((item) => item.id === activeConsole.id ? { ...item, hostname: input.slice(input.indexOf(' ') + 1), name: input.slice(input.indexOf(' ') + 1) } : item))
      response = []
    } else if (parts[0] === 'show' && parts[1] === 'ip') response = ['Interface              IP-Address      OK? Method Status                Protocol', 'GigabitEthernet0/0/0    unassigned      YES unset  administratively down down', 'GigabitEthernet0/0/1    unassigned      YES unset  administratively down down']
    else if (parts[0] === 'show' && parts[1] === 'running-config') response = [`Building configuration...`, `hostname ${deviceName}`, '!', 'interface GigabitEthernet0/0/0', ' no ip address', ' shutdown', '!']
    else if (parts[0] === 'configure') response = ['Enter configuration commands, one per line. End with CNTL/Z.']
    else if (parts[0] === 'clear') response = ['']
    else if (parts[0] === 'interface' || parts[0] === 'ip' || parts[0] === 'no' || parts[0] === 'exit') response = ['']
    else response = [`% Unrecognized command: ${input}`, 'Type "help" for available sandbox commands.']
    setCommandLog((current) => input === 'clear' ? [`${deviceName}>`] : [...current, `${deviceName}> ${input}`, ...response, `${deviceName}>`])
    setCommand('')
  }

  const positionOf = (id: number) => devices.find((item) => item.id === id)

  return (
    <main className="lab-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="NetLab home"><span className="brand-mark"><Network size={19} /></span><span>NET<span className="brand-accent">LAB</span></span><span className="brand-divider" /><small>PACKET TRACER</small></a>
        <nav className="main-nav" aria-label="Main navigation"><a className="nav-active" href="#lab">Workspace</a><a href="#devices">Devices</a><a href="#console">Console</a></nav>
        <div className="top-actions"><span className="online-pill"><span /> SIMULATION READY</span><button className="icon-button" aria-label="Help"><CircleHelp size={17} /></button><button className="avatar" aria-label="User account">N</button></div>
      </header>

      <section className="workspace-heading" id="lab">
        <div><div className="eyebrow"><span className="eyebrow-line" /> NETWORK ENGINEERING WORKSPACE</div><h1>Network sandbox</h1><p className="subheading">Build a topology. Connect devices. Configure from the console.</p></div>
        <div className="heading-actions"><label className="lab-name-label">LAB NAME<input aria-label="Lab name" defaultValue="My network lab" /></label><button className="secondary-button" onClick={() => { setDevices(initialDevices); setLinks([{ id: 1, a: 1, b: 2 }, { id: 2, a: 2, b: 3 }, { id: 3, a: 2, b: 4 }]); setSelectedId(1); setNotice('Example topology restored'); window.setTimeout(() => setNotice(''), 2200) }}><FolderOpen size={15} /> Reset lab</button><button className="primary-button" onClick={() => { setNotice('Lab saved in this session'); window.setTimeout(() => setNotice(''), 2200) }}><Check size={15} /> Save lab</button></div>
      </section>

      <section className="toolbar" aria-label="Topology tools">
        <div className="tool-group"><button className={`tool-button ${tool === 'select' ? 'tool-active' : ''}`} onClick={() => { setTool('select'); setCableStart(null) }}><Eye size={15} /> Select</button><button className={`tool-button ${tool === 'cable' ? 'tool-active' : ''}`} onClick={() => { setTool(tool === 'cable' ? 'select' : 'cable'); setCableStart(null) }}><Cable size={16} /> Cable</button></div>
        <div className="toolbar-separator" /><span className="toolbar-hint">{tool === 'cable' ? 'Choose two devices to connect' : 'Drag devices to arrange your topology'}</span><div className="toolbar-right"><span className="device-count"><Network size={15} /> {devices.length} devices</span><button className="fit-button" onClick={() => { setDevices((current) => current.map((d, i) => ({ ...d, x: [48, 48, 19, 78][i % 4], y: [31, 66, 82, 82][i % 4] }))) }}><Maximize2 size={15} /> Fit view</button></div>
      </section>

      <section className="lab-body">
        <aside className="device-panel" id="devices">
          <div className="panel-heading"><span><Layers3 size={16} /> Device library</span><span className="available-badge">4 TYPES</span></div>
          <div className="panel-tabs"><button className={sidebarTab === 'Devices' ? 'panel-tab active' : 'panel-tab'} onClick={() => setSidebarTab('Devices')}><Cpu size={14} /> Devices</button><button className={sidebarTab === 'Connections' ? 'panel-tab active' : 'panel-tab'} onClick={() => setSidebarTab('Connections')}><Cable size={14} /> Connections</button></div>
          {sidebarTab === 'Devices' ? <><div className="search-box"><Search size={15} /><input aria-label="Search device library" placeholder="Search devices..." value={search} onChange={(event) => setSearch(event.target.value)} /></div><div className="vendor-filter"><span>DEVICE TYPE</span><button>All devices <ChevronDown size={14} /></button></div><div className="device-list">{filteredKinds.map((kind) => <button className="device-card" key={kind} onClick={() => addDevice(kind)}><span className={`device-icon ${deviceInfo[kind].color}`}><DeviceGlyph kind={kind} /></span><span className="device-card-copy"><strong>{kind}</strong><small>{deviceInfo[kind].model}</small></span><span className="add-device"><Plus size={17} /></span></button>)}{filteredKinds.length === 0 && <p className="empty-search">No matching device types</p>}</div><div className="panel-footnote"><span className="footnote-icon"><Command size={14} /></span><span>Click a device to add it to your topology.</span></div></> : <div className="connection-library"><p>Choose the Cable tool, then click two devices to connect them.</p><div className="connection-option"><span className="cable-swatch" /> Copper straight-through <small>RJ-45</small></div><div className="connection-option"><span className="cable-swatch crossover" /> Copper crossover <small>RJ-45</small></div><div className="connection-option"><span className="cable-swatch fiber" /> Fiber optic <small>LC</small></div></div>}
        </aside>

        <section className="topology-panel" aria-label="Network topology canvas">
          <div className="canvas-toolbar"><span><span className="live-dot" /> TOPOLOGY CANVAS</span><span className="canvas-helper">{tool === 'cable' ? 'Select a source, then a destination' : 'Select a device to inspect · Double-click to open console'}</span></div>
          <div className={`topology-canvas ${tool === 'cable' ? 'cable-mode' : ''}`} ref={canvasRef}>
            <div className="canvas-grid" />
            <svg className="cable-layer" aria-label="Device connections">{links.map((link) => { const a = positionOf(link.a); const b = positionOf(link.b); if (!a || !b || !canvasRef.current) return null; return <g key={link.id}><line x1={`${a.x}%`} y1={`${a.y}%`} x2={`${b.x}%`} y2={`${b.y}%`} className="cable-line" /><circle cx={`${(a.x + b.x) / 2}%`} cy={`${(a.y + b.y) / 2}%`} r="3.5" className="cable-joint" /></g> })}</svg>
            {devices.map((device) => <button key={device.id} className={`topology-node ${selectedId === device.id ? 'node-selected' : ''} ${cableStart === device.id ? 'node-cable-start' : ''}`} style={{ left: `${device.x}%`, top: `${device.y}%` }} onPointerDown={(event) => onPointerDown(event, device.id)} onPointerMove={(event) => onPointerMove(event, device.id)} onDoubleClick={() => { setConsoleId(device.id); setCommandLog([`Cisco IOS Software, Version 15.2`, `Copyright (c) 1986-2026 Cisco Systems`, `Type "help" for available sandbox commands.`, '', `${device.hostname}>`]) }} aria-label={`${device.kind} ${device.name}${tool === 'cable' ? ', select to cable' : ', double-click to open console'}`}><span className={`node-glyph ${deviceInfo[device.kind].color}`}><DeviceGlyph kind={device.kind} size={27} /></span><span className="node-label">{device.name}</span><span className="node-model">{device.model}</span><span className={`node-state ${device.status === 'On' ? 'state-on' : 'state-off'}`} /></button>)}
            {devices.length === 0 && <div className="empty-canvas"><Network size={36} /><strong>Your topology starts here</strong><span>Add a device from the library to begin building your lab.</span></div>}
            <div className="canvas-legend"><span><i className="legend-device" /> Device</span><span><i className="legend-cable" /> Ethernet cable</span></div>
            <div className="zoom-control"><button aria-label="Zoom out" onClick={() => setNotice('Canvas zoom adjusted')}>−</button><span>100%</span><button aria-label="Zoom in" onClick={() => setNotice('Canvas zoom adjusted')}>+</button></div>
          </div>
        </section>

        <aside className="inspector-panel"><div className="panel-heading"><span><Settings2 size={16} /> Inspector</span>{selected && <span className="selected-badge">SELECTED</span>}</div>{selected ? <div className="inspector-content"><div className="inspector-device"><span className={`inspector-glyph ${deviceInfo[selected.kind].color}`}><DeviceGlyph kind={selected.kind} size={27} /></span><div><h2>{selected.name}</h2><p>{selected.kind} · {selected.model}</p></div></div><div className="status-row"><span>Power state</span><span className="status-value"><i className={`status-indicator ${selected.status === 'On' ? 'state-on' : 'state-off'}`} />{selected.status}</span></div><div className="inspector-section"><div className="section-title">DEVICE SETTINGS</div><label>Hostname<input value={selected.hostname} onChange={(event) => setDevices((current) => current.map((item) => item.id === selected.id ? { ...item, hostname: event.target.value, name: event.target.value } : item))} /></label><label>Model<input value={selected.model} readOnly /></label></div><div className="inspector-section"><div className="section-title">CONNECTIONS <span>{selectedLinks.length}</span></div>{selectedLinks.length ? selectedLinks.map((link) => { const other = positionOf(link.a === selected.id ? link.b : link.a); return <div key={link.id} className="link-row"><span className="link-dot" /><span>{other?.name ?? 'Device'}</span><span className="link-type">Ethernet</span><button aria-label={`Remove cable to ${other?.name}`} onClick={() => setLinks((current) => current.filter((item) => item.id !== link.id))}><X size={14} /></button></div> }) : <p className="no-links">No cables connected yet.</p>}</div><div className="inspector-actions"><button className="console-button" onClick={() => { setConsoleId(selected.id); setCommandLog(['Cisco IOS Software, Version 15.2', 'Copyright (c) 1986-2026 Cisco Systems', 'Type "help" for available sandbox commands.', '', `${selected.hostname}>`]) }}><Terminal size={15} /> Open console</button><button className="delete-button" onClick={() => removeDevice(selected.id)}><Trash2 size={15} /> Delete device</button></div></div> : <div className="inspector-empty"><Settings2 size={23} /><strong>No device selected</strong><span>Select a device on the canvas to view its settings and connections.</span></div>}</aside>
      </section>

      {notice && <div className="toast" role="status"><Check size={15} /> {notice}</div>}

      {activeConsole && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setConsoleId(null) }}><section className="console-window" id="console" role="dialog" aria-modal="true" aria-label={`${activeConsole.name} console`}><div className="console-header"><div className="console-title"><span className="console-led" /><span>{activeConsole.name}</span><span className="console-subtitle">CLI CONSOLE</span></div><button aria-label="Close console" className="icon-button" onClick={() => setConsoleId(null)}><X size={18} /></button></div><div className="console-status"><span><span className="live-dot" /> SESSION ACTIVE</span><span>{activeConsole.model}</span><span>LOCAL SIMULATION</span></div><div className="terminal-output" aria-live="polite">{commandLog.map((line, index) => <div key={`${index}-${line}`} className={line.startsWith('%') ? 'terminal-error' : ''}>{line || '\u00a0'}</div>)}</div><form className="terminal-form" onSubmit={runCommand}><span className="terminal-prompt">{activeConsole.hostname}&gt;</span><input autoFocus aria-label="Enter a Cisco IOS sandbox command" placeholder="Type a command..." value={command} onChange={(event) => setCommand(event.target.value)} /><button type="submit" aria-label="Run command"><span>RUN</span><Plus size={14} /></button></form><div className="terminal-footer"><span><ShieldCheck size={13} /> Isolated sandbox · no external network access</span><span>Enter ↵ to run</span></div></section></div>}

      <footer className="status-bar"><span><Activity size={13} /> All systems operational</span><span>NETLAB SANDBOX <b>·</b> SESSION LOCAL</span><span><span className="live-dot" /> Ready</span></footer>
    </main>
  )
}
