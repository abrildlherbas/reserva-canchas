"use client";
import { useEffect, useState } from "react";

type Cancha = {
  id: string;
  nombre: string;
  tiene_techo: boolean;
};

type Cliente = {
  id: string;
  nombre: string;
};

type Reserva = {
  fecha: string;
  hora: string;
  cancha_id: string;
  cliente_id: string;
  lluvia: boolean;
};

const CANCHAS_BASE: Cancha[] = [
  { id: "1", nombre: "Cancha 1", tiene_techo: false },
  { id: "2", nombre: "Cancha 2", tiene_techo: false },
  { id: "4", nombre: "Cancha 4", tiene_techo: false },
  { id: "5", nombre: "Cancha 5", tiene_techo: false },
  { id: "6", nombre: "Cancha 6", tiene_techo: false },
];

const HORARIOS = ["10:00", "13:00", "14:00", "20:00", "23:00"];

async function leerJsonSeguro(res: Response) {
  const texto = await res.text();
  if (!texto) return null;
  return JSON.parse(texto);
}

export default function Home() {
  const [fecha, setFecha] = useState("2026-12-03");
  const [canchas, setCanchas] = useState<Cancha[]>(CANCHAS_BASE);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [reservas, setReservas] = useState<Reserva[]>([]);

  const [canchaId, setCanchaId] = useState("1");
  const [hora, setHora] = useState("13:00");
  const [clienteNombre, setClienteNombre] = useState("");
  const [lluvia, setLluvia] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [errorSheets, setErrorSheets] = useState("");

  async function cargar() {
    try {
      setErrorSheets("");
      const res = await fetch("/api/reservas", { cache: "no-store" });
      const data = await leerJsonSeguro(res);

      if (!res.ok) {
        setErrorSheets(
          data?.error ||
            `Error al consultar Google Sheets (HTTP ${res.status})`,
        );
        return;
      }

      if (data) {
        if (Array.isArray(data.canchas) && data.canchas.length > 0) {
          setCanchas(data.canchas);
        }
        if (Array.isArray(data.clientes)) setClientes(data.clientes);
        if (Array.isArray(data.reservas)) setReservas(data.reservas);
      }
    } catch (err) {
      console.error(err);
      setErrorSheets("No se pudo conectar con /api/reservas");
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  async function reservar(e: React.FormEvent) {
    e.preventDefault();
    setMensaje("");

    try {
      const res = await fetch("/api/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha,
          hora,
          cancha_id: canchaId,
          cliente_nombre: clienteNombre,
          lluvia,
        }),
      });

      const data = await leerJsonSeguro(res);

      if (!res.ok) {
        setMensaje(data?.error || `Error al reservar (HTTP ${res.status})`);
        return;
      }

      setClienteNombre("");
      setLluvia(false);
      setMensaje("Reserva guardada en Google Sheets");
      cargar();
    } catch (err) {
      console.error(err);
      setMensaje("Error de red al guardar la reserva");
    }
  }

  const reservasDelDia = reservas.filter((r) => r.fecha === fecha);

  function getClienteNombre(id: string) {
    return clientes.find((c) => c.id === id)?.nombre || `ID ${id}`;
  }

  return (
    <main className="max-w-4xl mx-auto p-6 space-y-6 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Gestión de Canchas</h1>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="font-medium">Fecha:</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="border rounded px-3 py-1"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={lluvia}
              onChange={(e) => setLluvia(e.target.checked)}
            />
            Lluvia
          </label>
        </div>
      </div>

      {errorSheets && (
        <div className="p-3 rounded bg-red-100 text-red-800 text-sm">
          {errorSheets}
        </div>
      )}

      <div className="overflow-x-auto border rounded">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 border">Horario</th>
              <th className="p-2 border">Disponibles</th>
              {canchas.map((c) => (
                <th key={c.id} className="p-2 border">
                  {c.nombre} {c.tiene_techo ? "(Techada)" : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HORARIOS.map((h) => {
              const hayLluvia =
                lluvia || reservasDelDia.some((r) => r.hora === h && r.lluvia);

              const disponiblesCount = canchas.filter((c) => {
                const ocupada = reservasDelDia.some(
                  (r) => r.hora === h && r.cancha_id === c.id,
                );
                const bloqueadaPorLluvia = !c.tiene_techo && hayLluvia;
                return !ocupada && !bloqueadaPorLluvia;
              }).length;

              return (
                <tr key={h}>
                  <td className="p-2 border font-semibold">{h}</td>
                  <td className="p-2 border font-medium text-gray-700">
                    {disponiblesCount} / {canchas.length}
                  </td>
                  {canchas.map((c) => {
                    const ocupada = reservasDelDia.find(
                      (r) => r.hora === h && r.cancha_id === c.id,
                    );
                    const bloqueadaPorLluvia =
                      !c.tiene_techo && (hayLluvia || ocupada?.lluvia);

                    if (bloqueadaPorLluvia) {
                      return (
                        <td
                          key={c.id}
                          className="p-2 border bg-amber-100 text-amber-900"
                        >
                          Lluvia (No disp.)
                        </td>
                      );
                    }

                    if (ocupada) {
                      return (
                        <td
                          key={c.id}
                          className="p-2 border bg-red-100 text-red-800"
                        >
                          {getClienteNombre(ocupada.cliente_id)}
                        </td>
                      );
                    }

                    return (
                      <td
                        key={c.id}
                        className="p-2 border bg-green-100 text-green-800"
                      >
                        Libre
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={reservar}
        className="border rounded p-4 space-y-3 bg-gray-50"
      >
        <h2 className="font-semibold">Nueva Reserva</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={canchaId}
            onChange={(e) => setCanchaId(e.target.value)}
            className="border rounded p-2"
          >
            {canchas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>

          <select
            value={hora}
            onChange={(e) => setHora(e.target.value)}
            className="border rounded p-2"
          >
            {HORARIOS.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>

          <input
            type="text"
            required
            placeholder="Quién reserva"
            value={clienteNombre}
            onChange={(e) => setClienteNombre(e.target.value)}
            className="border rounded p-2"
          />
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={lluvia}
            onChange={(e) => setLluvia(e.target.checked)}
          />
          Marcar lluvia
        </label>

        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded"
        >
          Reservar
        </button>

        {mensaje && <p className="text-sm font-medium">{mensaje}</p>}
      </form>
    </main>
  );
}
