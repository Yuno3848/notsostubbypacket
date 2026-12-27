export type WlanSecurity = 'Open' | 'WPA2-PSK' | 'WPA3-SAE'

export type WlanProfile = {
  id: number
  wlanId: number
  ssid: string
  security: WlanSecurity
  passphrase: string
  interface: string
  vlan: number | null
  enabled: boolean
}

export type WlcSettings = {
  name: string
  managementIp: string
  managementMask: string
  gateway: string
  managementVlan: number | null
  dhcpServer: string
  countryCode: string
  sysLocation: string
}

export type ApSettings = {
  channel24: number
  channel5: number
}

export const maxWlans = 16
export const wlcCountryCodes = ['US', 'CA', 'GB', 'DE', 'FR', 'IN', 'AU', 'JP', 'SG', 'BR']
export const channel24Options = [1, 6, 11]
export const channel5Options = [36, 40, 44, 48, 52, 56, 60, 64, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 149, 153, 157, 161]

export const isIpv4 = (value: string) => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(value)

export function defaultWlcSettings(name: string): WlcSettings {
  return {
    name,
    managementIp: '',
    managementMask: '255.255.255.0',
    gateway: '',
    managementVlan: null,
    dhcpServer: '',
    countryCode: 'US',
    sysLocation: '',
  }
}

export const defaultApSettings: ApSettings = { channel24: 6, channel5: 36 }
