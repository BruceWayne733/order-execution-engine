import type { WebSocket } from 'ws';
import type { WsEvent } from './types.js';

export class WsHub {
  private readonly socketsByOrderId = new Map<string, Set<WebSocket>>();

  subscribe(orderId: string, socket: WebSocket): void {
    const set = this.socketsByOrderId.get(orderId) ?? new Set<WebSocket>();
    set.add(socket);
    this.socketsByOrderId.set(orderId, set);

    socket.on('close', () => {
      const cur = this.socketsByOrderId.get(orderId);
      if (!cur) return;
      cur.delete(socket);
      if (cur.size === 0) this.socketsByOrderId.delete(orderId);
    });
  }

  publish(orderId: string, evt: WsEvent): void {
    const set = this.socketsByOrderId.get(orderId);
    if (!set) return;
    const payload = JSON.stringify(evt);
    for (const s of set) {
      if (s.readyState === s.OPEN) s.send(payload);
    }
  }
}
