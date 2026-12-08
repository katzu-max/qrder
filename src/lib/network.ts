import os from "os";

export interface NetworkInfo {
  ip: string;
  port: number;
  interfaceName: string;
  isLocalhost: boolean;
  baseUrl: string;
}

/**
 * Detect the host machine's active local LAN IPv4 address.
 * Prioritizes physical Wi-Fi and Ethernet adapters with private subnets (192.168.x.x, 10.x.x.x, 172.16-31.x.x).
 * Excludes virtual adapters (WSL, VMware, VirtualBox, loopback, APIPA 169.254.x.x).
 */
export function getLocalIpAddress(): string {
  // Check for explicit environment override
  if (process.env.HOST_IP && process.env.HOST_IP !== "0.0.0.0") {
    return process.env.HOST_IP;
  }

  const interfaces = os.networkInterfaces();
  const candidates: Array<{ name: string; address: string; score: number }> = [];

  for (const name of Object.keys(interfaces)) {
    const list = interfaces[name] || [];
    for (const iface of list) {
      if (iface.family === "IPv4" && !iface.internal) {
        const addr = iface.address;
        const lowerName = name.toLowerCase();

        // Exclude virtual and container interfaces
        if (
          lowerName.includes("wsl") ||
          lowerName.includes("hyper-v") ||
          lowerName.includes("vmware") ||
          lowerName.includes("virtualbox") ||
          lowerName.includes("vethernet") ||
          lowerName.includes("docker") ||
          lowerName.includes("vpn") ||
          addr.startsWith("169.254.") // APIPA
        ) {
          continue;
        }

        // Score based on standard local network ranges and interface names
        let score = 0;
        if (lowerName.includes("wi-fi") || lowerName.includes("wlan") || lowerName.includes("wireless")) {
          score += 50; // Priority for Wi-Fi for mobile phone access
        } else if (lowerName.includes("ethernet") || lowerName.includes("eth") || lowerName.includes("lan")) {
          score += 40; // Secondary priority for physical Ethernet
        }

        if (addr.startsWith("192.168.")) {
          score += 20; // Most common home/office Wi-Fi router range
        } else if (addr.startsWith("10.")) {
          score += 15;
        } else if (addr.startsWith("172.")) {
          score += 10;
        }

        candidates.push({ name, address: addr, score });
      }
    }
  }

  // Sort candidates by score descending
  candidates.sort((a, b) => b.score - a.score);

  if (candidates.length > 0) {
    return candidates[0].address;
  }

  return "127.0.0.1";
}

/**
 * Get comprehensive network configuration for QRDER demonstration
 */
export function getNetworkInfo(customPort?: number): NetworkInfo {
  const port = customPort || parseInt(process.env.PORT || "3000", 10);
  const ip = getLocalIpAddress();
  const isLocalhost = ip === "127.0.0.1" || ip === "localhost";
  const baseUrl = `http://${ip}:${port}`;

  return {
    ip,
    port,
    interfaceName: isLocalhost ? "Loopback" : "Local Area Network",
    isLocalhost,
    baseUrl,
  };
}
