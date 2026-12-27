export default {
  async fetch(request) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const u = new URL(request.url);
    const text = u.searchParams.get("text") || "مرحبا";
    const voice = u.searchParams.get("voice") || "ar-IQ-BasselNeural";
    const rate = u.searchParams.get("rate") || "+0%";
    const pitch = u.searchParams.get("pitch") || "+0Hz";

    const host = ["speech", "platform", "bing", "com"].join(".");
    const path = "/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=6A5AA1D4EAFF4E9FB37E23D68491D6F4";
    const wsUrl = "wss://" + host + path;

    const reqId = crypto.randomUUID().replace(/-/g, "");
    const ns = ["http:/", "www.w3.org", "2001", "10", "synthesis"].join("/");
    const ssml = `<speak version='1.0' xmlns='${ns}' xml:lang='ar-IQ'><voice name='${voice}'><prosody rate='${rate}' pitch='${pitch}'>${text}</prosody></voice></speak>`;

    const audioChunks = await new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const chunks = [];
      ws.onopen = () => {
        ws.send(`Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":false,"wordBoundaryEnabled":false},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`);
        ws.send(`X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n${ssml}`);
      };
      ws.onmessage = async (ev) => {
        if (typeof ev.data === "string" && ev.data.includes("Path:turn.end")) {
          ws.close();
          resolve(chunks);
        } else if (ev.data instanceof Blob || ev.data instanceof ArrayBuffer) {
          const buf = ev.data instanceof Blob ? await ev.data.arrayBuffer() : ev.data;
          const view = new DataView(buf);
          const headerLen = view.getUint16(0);
          if (buf.byteLength > headerLen + 2) chunks.push(buf.slice(headerLen + 2));
        }
      };
      ws.onerror = reject;
    });

    return new Response(new Blob(audioChunks), {
      headers: { ...cors, "Content-Type": "audio/mpeg" }
    });
  }
};
