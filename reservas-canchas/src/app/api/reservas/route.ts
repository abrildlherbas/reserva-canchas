import { NextResponse, connection } from "next/server";
import { getSheets, SPREADSHEET_ID } from "@/lib/sheets";

export async function GET() {
  await connection();
  const sheets = getSheets();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: "Reservas!A2:I",
  });

  const rows = res.data.values || [];
  const reservas = rows.map((r) => ({
    id: r[0] || "",
    fecha: r[1] || "",
    hora_inicio: r[2] || "",
    duracion_hs: Number(r[3] || 1),
    cancha: r[4] || "",
    cliente_nombre: r[5] || "",
    cliente_telefono: r[6] || "",
    sena_abonada: r[7] || "NO",
    estado: r[8] || "CONFIRMADA",
  }));

  return NextResponse.json(reservas);
}

export async function POST(req: Request) {
  const body = await req.json();
  const { fecha, hora_inicio, cancha, cliente_nombre, cliente_telefono, sena_abonada } = body;

  const sheets = getSheets();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: "Reservas!A2:I",
  });

  const rows = res.data.values || [];
  const sePisa = rows.some(
    (r) =>
      r[1] === fecha &&
      r[2] === hora_inicio &&
      r[4] === String(cancha) &&
      r[8] !== "CANCELADA"
  );

  if (sePisa) {
    return NextResponse.json(
      { error: `La cancha ${cancha} ya está ocupada el ${fecha} a las ${hora_inicio}.` },
      { status: 409 }
    );
  }

  const nuevoId = `RES-${rows.length + 1}`;
  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: "Reservas!A:I",
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[
        nuevoId,
        fecha,
        hora_inicio,
        1,
        String(cancha),
        cliente_nombre,
        cliente_telefono || "-",
        sena_abonada ? "SI" : "NO",
        sena_abonada ? "CONFIRMADA" : "PENDIENTE_SENA",
      ]],
    },
  });

  return NextResponse.json({ ok: true, id: nuevoId });
}
