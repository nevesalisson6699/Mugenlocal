/**
 * MUGEN: BATTLEWORLD — Stub de Netplay P2P (Preparado para v0.2)
 *
 * Mantém a interface pronta para futura conexão WebRTC DataChannel
 * com rollback/delay-based sync sem gerar erros ou dependências externas.
 */

export class NetplayClient {
  constructor() {
    this.status = 'idle';
    this.roomCode = '';
    this.message = 'Modo Online P2P em desenvolvimento — chega na v0.2';
  }

  _generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    return `BW-${suffix}`;
  }

  createRoom() {
    this.roomCode = this._generateCode();
    this.status = 'stub_room_created';
    this.message = `Sala ${this.roomCode} reservada localmente. Modo Online P2P em desenvolvimento — chega na v0.2`;
    return {
      ok: false,
      stub: true,
      roomCode: this.roomCode,
      message: this.message,
    };
  }

  joinRoom(code) {
    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) {
      this.status = 'validation_error';
      this.message = 'Digite um código de sala válido (ex.: BW-7X4K).';
      return { ok: false, stub: true, roomCode: '', message: this.message };
    }
    this.roomCode = normalized;
    this.status = 'stub_join_pending';
    this.message = `Código ${normalized} registrado. Modo Online P2P em desenvolvimento — chega na v0.2`;
    return { ok: false, stub: true, roomCode: normalized, message: this.message };
  }

  disconnect() {
    this.status = 'idle';
    this.roomCode = '';
    this.message = 'Modo Online P2P em desenvolvimento — chega na v0.2';
  }

  getStatus() {
    return {
      status: this.status,
      roomCode: this.roomCode,
      message: this.message,
      versionTarget: '0.2.0',
    };
  }
}
