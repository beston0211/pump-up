/** Reads one raw analyser result message (HL7 v2.5 ORU^R30, cobas liat layout) in the browser. Works offline. */
export interface MachineResult {
  id: string;
  sample: string;
  device: string;
  lot: string;
  time: Date | null;
  result: "Detected" | "Not Detected" | "Invalid" | "Indeterminate" | "Aborted" | string;
}

export function parseHl7(text: string): MachineResult {
  const lines = text.split(/\r?\n|\r/).map((l) => l.trim());
  const seg = (name: string, nth = 0) => lines.filter((l) => l.startsWith(name + "|"))[nth]?.split("|") ?? [];
  const msh = seg("MSH"), pid = seg("PID"), run = seg("NTE", 0), head = seg("OBX", 0), res = seg("OBX", 1);
  const kv = Object.fromEntries((run[3] ?? "").split(";").map((p) => p.split("=") as [string, string]));
  const t = head[19] ?? msh[6] ?? "";
  const time = t.length >= 14 ? new Date(`${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}:${t.slice(12, 14)}Z`) : null;
  return { id: msh[9] ?? "", sample: pid[3] ?? "", device: kv.Device ?? "", lot: kv.TubeLot ?? "", time, result: res[5] ?? "" };
}
