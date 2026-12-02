"use client";
import { useEffect, useState } from "react";

type Reserva = {
  id: string;
  fecha: string;
  hora_inicio: string;
  cancha: string;
  cliente_nombre: string;
  sena_abonada: string;
  estado: string;
};

const CANCHAS = ["1", "2", "4", "5", "6"];
const HORARIOS = ["10:00", "13:00", "14:00", "20:00", "23:00"];

export default function Home() {
  const [fecha, setFecha] = useState("2026-12-03");
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [cancha, setCancha] = useState("1");
  const [hora, setHora] = useState("13:00");
  const [cliente, setCliente] = useState("");
  const [sena, setSena] = useState(false);
  const [mensaje, setMensaje] = useState("");

  async function cargar() {
    const res = await fetch("/api/reservas");
    const data = await res.json();
    if (Array.isArray(data)) setReservas(data);
  }

  useEffect(() => {
    cargar();
  }, []);

  async function reservar(e: React.FormEvent) {
    e.preventDefault();
    setMensaje("");
    const res = await fetch("/api/reservas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fecha,
        hora_inicio: hora,
        cancha,
        cliente_nombre: cliente,
        sena_abonada: sena,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMensaje(data.error || "Error al reservar");
      return;
    }
    setCliente("");
    setMensaje("Reserva guardada en Google Sheets");
    cargar();
  }

  const delDia = reservas.filter((r) => r.fecha === fecha && r.estado !== "CANCELADA");

  return (
    <main className="max-w-4xl mx-auto p-6 space-y-6 font-sans">
      <h1 className="text-2xl font-bold">Gestión de Canchas</h1>

      <div className="flex items-center gap-3">
        <label className="font-medium">Fecha:</label>
        <input
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          className="border rounded px-3 py-1"
        />
      </div>

      <div className="overflow-x-auto border rounded">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 border">Horario</th>
              {CANCHAS.map((c) => (
                <th key={c} className="p-2 border">Cancha {c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HORARIOS.map((h) => (
              <tr key={h}>
                <td className="p-2 border font-semibold">{h}</td>
                {CANCHAS.map((c) => {
                  const ocupada = delDia.find((r) => r.hora_inicio === h && r.cancha === c);
                  return (
                    <td
                      key={c}
                      className={`p-2 border ${ocupada ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}
                    >
                      {ocupada
                        ? `${ocupada.cliente_nombre} (Seña: ${ocupada.sena_abonada})`
                        : "Libre"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={reservar} className="border rounded p-4 space-y-3 bg-gray-50">
        <h2 className="font-semibold">Nueva Reserva</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={cancha} onChange={(e) => setCancha(e.target.value)} className="border rounded p-2">
            {CANCHAS.map((c) => (
              <option key={c} value={c}>Cancha {c}</option>
            ))}
          </select>
          <select value={hora} onChange={(e) => setHora(e.target.value)} className="border rounded p-2">
            {HORARIOS.map((h) => (
              <option key={h} value={h}>{h}</option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Quién reserva"
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
            className="border rounded p-2"
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={sena} onChange={(e) => setSena(e.target.checked)} />
          Pagó seña
        </label>
        <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">
          Reservar
        </button>
        {mensaje && <p className="text-sm font-medium">{mensaje}</p>}
      </form>
    </main>
  );
}
