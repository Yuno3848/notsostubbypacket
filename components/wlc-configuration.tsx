'use client'

import { useState, type FormEvent } from 'react'
import { Radio, Trash2, Wifi } from 'lucide-react'
import { channel24Options, channel5Options, isIpv4, maxWlans, wlcCountryCodes, type WlanProfile, type WlanSecurity, type WlcSettings } from '@/lib/wlc'

export type AccessPointSummary = {
  id: number
  name: string
  model: string
  joined: boolean
  channel24: number
  channel5: number
  radio24Enabled: boolean
  radio5Enabled: boolean
}

export type AccessPointChanges = {
  channel24?: number
  channel5?: number
  radio24Enabled?: boolean
  radio5Enabled?: boolean
}

type Section = 'general' | 'management' | 'wlans' | 'aps'
type Feedback = { tone: 'ok' | 'error'; text: string }

const sections: { id: Section; label: string; title: string; description: string }[] = [
  { id: 'general', label: 'General', title: 'General', description: 'System identity advertised by the controller to access points.' },
  { id: 'management', label: 'Management', title: 'Management interface', description: 'Address used to reach the WLC and to source access point management traffic.' },
  { id: 'wlans', label: 'WLANs', title: 'WLANs', description: 'Wireless LAN profiles broadcast by joined access points.' },
  { id: 'aps', label: 'Access points', title: 'Access points', description: 'Radios on Aironet access points associated with this controller.' },
]

const securityOptions: { value: WlanSecurity; label: string }[] = [
  { value: 'WPA2-PSK', label: 'WPA2-PSK' },
  { value: 'WPA3-SAE', label: 'WPA3-SAE' },
  { value: 'Open', label: 'Open (no security)' },
]

const initialWlanDraft = { ssid: '', security: 'WPA2-PSK' as WlanSecurity, passphrase: '', vlan: '' }

export function WlcConfiguration({
  settings, wlans, accessPoints, onChange, onUpdateAccessPoint,
}: {
  settings: WlcSettings
  wlans: WlanProfile[]
  accessPoints: AccessPointSummary[]
  onChange: (changes: { wlc?: WlcSettings; wlans?: WlanProfile[] }) => void
  onUpdateAccessPoint: (id: number, changes: AccessPointChanges) => void
}) {
  const [section, setSection] = useState<Section>('general')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [generalDraft, setGeneralDraft] = useState({ name: settings.name, countryCode: settings.countryCode, sysLocation: settings.sysLocation })
  const [managementDraft, setManagementDraft] = useState({
    managementIp: settings.managementIp,
    managementMask: settings.managementMask || '255.255.255.0',
    gateway: settings.gateway,
    managementVlan: settings.managementVlan ? String(settings.managementVlan) : '',
    dhcpServer: settings.dhcpServer,
  })
  const [wlanDraft, setWlanDraft] = useState(initialWlanDraft)

  const activeSection = sections.find((item) => item.id === section) ?? sections[0]
  const managementUp = Boolean(settings.managementIp)
  const enabledWlans = wlans.filter((wlan) => wlan.enabled).length
  const joinedAps = accessPoints.filter((ap) => ap.joined).length
  const sortedWlans = [...wlans].sort((a, b) => a.wlanId - b.wlanId)
  const sectionDots: Record<Section, boolean> = { general: true, management: managementUp, wlans: enabledWlans > 0, aps: joinedAps > 0 }
  const status = section === 'general'
    ? { label: 'REV 8.10.185.0', on: true }
    : section === 'management'
      ? { label: managementUp ? 'MGMT UP' : 'MGMT DOWN', on: managementUp }
      : section === 'wlans'
        ? { label: `${enabledWlans} ACTIVE`, on: enabledWlans > 0 }
        : { label: `${joinedAps} JOINED`, on: joinedAps > 0 }

  function applyGeneral(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = generalDraft.name.trim()
    if (!name) {
      setFeedback({ tone: 'error', text: 'Enter a system name for the controller.' })
      return
    }
    onChange({ wlc: { ...settings, name, countryCode: generalDraft.countryCode, sysLocation: generalDraft.sysLocation.trim() } })
    setFeedback({ tone: 'ok', text: `Controller identity applied. The CLI prompt is now (${name}) >.` })
  }

  function applyManagement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const managementIp = managementDraft.managementIp.trim()
    const managementMask = managementDraft.managementMask.trim()
    const gateway = managementDraft.gateway.trim()
    const dhcpServer = managementDraft.dhcpServer.trim()
    const vlanInput = managementDraft.managementVlan.trim()
    if (!isIpv4(managementIp) || !isIpv4(managementMask)) {
      setFeedback({ tone: 'error', text: 'Enter a valid management IPv4 address and subnet mask.' })
      return
    }
    if (gateway && !isIpv4(gateway)) {
      setFeedback({ tone: 'error', text: 'Default gateway must be a valid IPv4 address.' })
      return
    }
    if (dhcpServer && !isIpv4(dhcpServer)) {
      setFeedback({ tone: 'error', text: 'DHCP server must be a valid IPv4 address.' })
      return
    }
    let managementVlan: number | null = null
    if (vlanInput) {
      const vlan = Number(vlanInput)
      if (!Number.isInteger(vlan) || vlan < 1 || vlan > 4094) {
        setFeedback({ tone: 'error', text: 'Management VLAN must be a whole number between 1 and 4094.' })
        return
      }
      managementVlan = vlan
    }
    onChange({ wlc: { ...settings, managementIp, managementMask, gateway, managementVlan, dhcpServer } })
    setFeedback({ tone: 'ok', text: `Management interface applied: ${managementIp} ${managementMask}${managementVlan ? ` on VLAN ${managementVlan}` : ', untagged'}.` })
  }

  function addWlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const ssid = wlanDraft.ssid.trim()
    const vlanInput = wlanDraft.vlan.trim()
    if (!ssid) {
      setFeedback({ tone: 'error', text: 'Enter a network name (SSID).' })
      return
    }
    if (wlans.length >= maxWlans) {
      setFeedback({ tone: 'error', text: `The controller already has the maximum of ${maxWlans} WLANs.` })
      return
    }
    if (wlans.some((wlan) => wlan.ssid.toLowerCase() === ssid.toLowerCase())) {
      setFeedback({ tone: 'error', text: 'A WLAN with this SSID already exists.' })
      return
    }
    if (wlanDraft.security !== 'Open' && (wlanDraft.passphrase.length < 8 || wlanDraft.passphrase.length > 63)) {
      setFeedback({ tone: 'error', text: 'The pre-shared key must be 8-63 characters.' })
      return
    }
    let vlan: number | null = null
    if (vlanInput) {
      const parsed = Number(vlanInput)
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 4094) {
        setFeedback({ tone: 'error', text: 'Client VLAN must be a whole number between 1 and 4094.' })
        return
      }
      vlan = parsed
    }
    const wlanId = Array.from({ length: maxWlans }, (_, index) => index + 1).find((id) => !wlans.some((wlan) => wlan.wlanId === id))
    if (!wlanId) {
      setFeedback({ tone: 'error', text: `The controller already has the maximum of ${maxWlans} WLANs.` })
      return
    }
    const wlan: WlanProfile = {
      id: Date.now(),
      wlanId,
      ssid,
      security: wlanDraft.security,
      passphrase: wlanDraft.security === 'Open' ? '' : wlanDraft.passphrase,
      interface: 'management',
      vlan,
      enabled: false,
    }
    onChange({ wlans: [...wlans, wlan] })
    setWlanDraft(initialWlanDraft)
    setFeedback({ tone: 'ok', text: `WLAN ${wlanId} "${ssid}" added. Enable it to broadcast the SSID.` })
  }

  function setWlanEnabled(wlan: WlanProfile, enabled: boolean) {
    onChange({ wlans: wlans.map((item) => item.id === wlan.id ? { ...item, enabled } : item) })
    setFeedback({ tone: 'ok', text: `WLAN ${wlan.wlanId} "${wlan.ssid}" ${enabled ? 'enabled and broadcasting' : 'disabled'}.` })
  }

  function removeWlan(wlan: WlanProfile) {
    onChange({ wlans: wlans.filter((item) => item.id !== wlan.id) })
    setFeedback({ tone: 'ok', text: `WLAN ${wlan.wlanId} "${wlan.ssid}" deleted.` })
  }

  return <section className="desktop-app-card server-services-card">
    <div className="desktop-app-heading"><Wifi size={22} /><div><h2>WLC configuration</h2><p>Configure WLANs, the management interface, and access point radios.</p></div></div>
    <div className="services-workbench">
      <nav className="services-nav" aria-label="WLC configuration">
        <h3>Controller</h3>
        {sections.map((item) => <button key={item.id} type="button" aria-current={section === item.id ? 'true' : undefined} className={section === item.id ? 'selected' : ''} onClick={() => { setSection(item.id); setFeedback(null) }}><span>{item.label}</span><i className={sectionDots[item.id] ? 'on' : ''} /></button>)}
      </nav>
      <div className="service-config-panel">
        <header className="service-config-heading">
          <div><span className="service-eyebrow">WIRELESS CONTROLLER</span><h3>{activeSection.title}</h3><p>{activeSection.description}</p></div>
          <span className={`wlc-status-pill ${status.on ? 'on' : ''}`}>{status.label}</span>
        </header>

        {section === 'general' && <section className="service-detail">
          <div className="service-detail-title"><div><h4>Controller identity</h4><p>Shown in &quot;show sysinfo&quot; and in access point join records.</p></div><span>SOFTWARE 8.10.185.0</span></div>
          <form className="service-entry-form" onSubmit={applyGeneral}>
            <label>System name<input required value={generalDraft.name} placeholder="WLC0" onChange={(event) => setGeneralDraft({ ...generalDraft, name: event.target.value })} /></label>
            <label>Country code<select value={generalDraft.countryCode} onChange={(event) => setGeneralDraft({ ...generalDraft, countryCode: event.target.value })}>{wlcCountryCodes.map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
            <label>System location<input value={generalDraft.sysLocation} placeholder="Building A - Floor 2" onChange={(event) => setGeneralDraft({ ...generalDraft, sysLocation: event.target.value })} /></label>
            <button className="desktop-apply-button" type="submit">Apply changes</button>
          </form>
        </section>}

        {section === 'management' && <section className="service-detail">
          <div className="service-detail-title"><div><h4>Management interface</h4><p>Applied to the controller and mirrored to its GigabitEthernet0/0 port.</p></div><span>{managementUp ? 'CONFIGURED' : 'UNCONFIGURED'}</span></div>
          <form className="service-entry-form" onSubmit={applyManagement}>
            <label>Management IP<input required value={managementDraft.managementIp} placeholder="192.168.1.250" onChange={(event) => setManagementDraft({ ...managementDraft, managementIp: event.target.value })} /></label>
            <label>Subnet mask<input required value={managementDraft.managementMask} placeholder="255.255.255.0" onChange={(event) => setManagementDraft({ ...managementDraft, managementMask: event.target.value })} /></label>
            <label>Default gateway<input value={managementDraft.gateway} placeholder="192.168.1.1" onChange={(event) => setManagementDraft({ ...managementDraft, gateway: event.target.value })} /></label>
            <label>Management VLAN<input inputMode="numeric" value={managementDraft.managementVlan} placeholder="Untagged" onChange={(event) => setManagementDraft({ ...managementDraft, managementVlan: event.target.value })} /></label>
            <label>DHCP server<input value={managementDraft.dhcpServer} placeholder="192.168.1.1" onChange={(event) => setManagementDraft({ ...managementDraft, dhcpServer: event.target.value })} /></label>
            <button className="desktop-apply-button" type="submit">Apply changes</button>
          </form>
        </section>}

        {section === 'wlans' && <section className="service-detail">
          <div className="service-detail-title"><div><h4>Wireless LANs</h4><p>New profiles are added disabled. Up to {maxWlans} WLANs can be configured.</p></div><span>{wlans.length} / {maxWlans} WLANS</span></div>
          <form className="service-entry-form" onSubmit={addWlan}>
            <label>Network name (SSID)<input required maxLength={32} value={wlanDraft.ssid} placeholder="Corp-WiFi" onChange={(event) => setWlanDraft({ ...wlanDraft, ssid: event.target.value })} /></label>
            <label>Layer 2 security<select value={wlanDraft.security} onChange={(event) => setWlanDraft({ ...wlanDraft, security: event.target.value as WlanSecurity })}>{securityOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            {wlanDraft.security !== 'Open' && <label>Pre-shared key<input required minLength={8} maxLength={63} autoComplete="off" value={wlanDraft.passphrase} placeholder="8-63 characters" onChange={(event) => setWlanDraft({ ...wlanDraft, passphrase: event.target.value })} /></label>}
            <label>Client VLAN (optional)<input inputMode="numeric" value={wlanDraft.vlan} placeholder="10" onChange={(event) => setWlanDraft({ ...wlanDraft, vlan: event.target.value })} /></label>
            <button className="desktop-apply-button" type="submit" disabled={wlans.length >= maxWlans}>Add WLAN</button>
          </form>
          {sortedWlans.length > 0
            ? <div className="service-table-wrap"><table className="service-table"><thead><tr><th>ID</th><th>SSID</th><th>Security</th><th>VLAN</th><th>Broadcast</th><th>Manage</th></tr></thead><tbody>
              {sortedWlans.map((wlan) => <tr key={wlan.id}>
                <td>{wlan.wlanId}</td>
                <td>{wlan.ssid}</td>
                <td>{wlan.security}</td>
                <td>{wlan.vlan ?? 'Untagged'}</td>
                <td><button type="button" role="switch" aria-checked={wlan.enabled} aria-label={`${wlan.enabled ? 'Disable' : 'Enable'} WLAN ${wlan.ssid}`} className={`service-toggle ${wlan.enabled ? 'service-enabled' : ''}`} onClick={() => setWlanEnabled(wlan, !wlan.enabled)}><span /></button></td>
                <td className="service-table-actions"><button type="button" className="service-icon-button" aria-label={`Delete WLAN ${wlan.ssid}`} onClick={() => removeWlan(wlan)}><Trash2 size={14} /></button></td>
              </tr>)}
            </tbody></table></div>
            : <p className="service-empty">No WLANs configured yet. Add a WLAN to broadcast an SSID.</p>}
        </section>}

        {section === 'aps' && <section className="service-detail">
          <div className="service-detail-title"><div><h4>Joined access points</h4><p>Radios on Aironet access points connected to this controller.</p></div><span>{accessPoints.length} APS</span></div>
          {accessPoints.length === 0
            ? <p className="service-empty">No access points in this topology. Add an Aironet 2802i from the device library, then connect it to this controller.</p>
            : <div className="ap-list">{accessPoints.map((ap) => <article className="ap-card" key={ap.id}>
              <header className="ap-card-head">
                <span className="ap-icon"><Radio size={15} /></span>
                <div><strong>{ap.name}</strong><small>{ap.model} · {ap.joined ? 'Joined over the management network' : 'Not connected to this controller'}</small></div>
                <span className={`ap-state ${ap.joined ? 'joined' : ''}`}>{ap.joined ? 'JOINED' : 'UNJOINED'}</span>
              </header>
              <div className="ap-radio-grid">
                {([
                  { slot: 'Radio 0', band: '2.4 GHz', channel: ap.channel24, options: channel24Options, enabled: ap.radio24Enabled, setChannel: (channel: number) => onUpdateAccessPoint(ap.id, { channel24: channel }), toggle: () => onUpdateAccessPoint(ap.id, { radio24Enabled: !ap.radio24Enabled }) },
                  { slot: 'Radio 1', band: '5 GHz', channel: ap.channel5, options: channel5Options, enabled: ap.radio5Enabled, setChannel: (channel: number) => onUpdateAccessPoint(ap.id, { channel5: channel }), toggle: () => onUpdateAccessPoint(ap.id, { radio5Enabled: !ap.radio5Enabled }) },
                ]).map((radio) => <div className="ap-radio" key={radio.slot}>
                  <div className="ap-radio-title"><strong>{radio.slot}</strong><small>{radio.band} · 20 MHz</small></div>
                  <div className="ap-radio-controls">
                    <label>Ch<select value={radio.channel} disabled={!ap.joined} onChange={(event) => radio.setChannel(Number(event.target.value))}>{radio.options.map((channel) => <option key={channel} value={channel}>{channel}</option>)}</select></label>
                    <div className="ap-radio-power">
                      <span>{radio.enabled ? 'On' : 'Off'}</span>
                      <button type="button" role="switch" aria-checked={radio.enabled} aria-label={`${radio.enabled ? 'Disable' : 'Enable'} ${ap.name} ${radio.band} radio`} disabled={!ap.joined} className={`service-toggle ${radio.enabled ? 'service-enabled' : ''}`} onClick={radio.toggle}><span /></button>
                    </div>
                  </div>
                </div>)}
              </div>
            </article>)}</div>}
          <p className="ap-note">Radio changes push immediately to the access point. Unjoined access points need a link to the controller before their radios can be managed.</p>
        </section>}

        {feedback && <p className={`wlc-feedback ${feedback.tone === 'error' ? 'error' : ''}`} role={feedback.tone === 'error' ? 'alert' : 'status'}>{feedback.text}</p>}
      </div>
    </div>
  </section>
}
