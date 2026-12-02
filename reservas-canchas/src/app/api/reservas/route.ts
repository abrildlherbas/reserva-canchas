import { NextResponse } from "next/server";
import { google } from "googleapis";

function getSheetsClient() {
  const spreadsheetId = process.env.SPREADSHEET_ID;
  const clientEmail = process.env.GOOGLE_SHEETS_CLIENT_EMAIL;
  const privateKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY?.replace(
    /\\n/g,
    "\n",
  );

  if (!spreadsheetId || !clientEmail || !privateKey) {
    throw new Error("Faltan variables de entorno de Google Sheets");
  }

  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey,
    },
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });
  return { sheets, spreadsheetId };
}

function esVerdadero(valor: unknown) {
  return ["TRUE", "SI", "SÍ", "1"].includes(
    String(valor || "")
      .trim()
      .toUpperCase(),
  );
}

export async function GET() {
  try {
    const { sheets, spreadsheetId } = getSheetsClient();

    const [resReservas, resCanchas, resClientes] = await Promise.all([
      sheets.spreadsheets.values.get({ spreadsheetId, range: "RESERVAS!A2:E" }),
      sheets.spreadsheets.values.get({ spreadsheetId, range: "CANCHA!A2:C" }),
      sheets.spreadsheets.values.get({ spreadsheetId, range: "CLIENTE!A2:B" }),
    ]);

    const canchas = (resCanchas.data.values ?? [])
      .filter((row) => row[0])
      .map(([id, nombre, tieneTecho]) => ({
        id: String(id).trim(),
        nombre: String(nombre || `Cancha ${id}`).trim(),
        tiene_techo: esVerdadero(tieneTecho),
      }));

    const clientes = (resClientes.data.values ?? [])
      .filter((row) => row[0])
      .map(([id, nombre]) => ({
        id: String(id).trim(),
        nombre: String(nombre || `Cliente ${id}`).trim(),
      }));

    const reservas = (resReservas.data.values ?? [])
      .filter((row) => row[0] && row[1] && row[2])
      .map(([fecha, hora, canchaId, clienteId, lluvia]) => ({
        fecha: String(fecha).trim(),
        hora: String(hora).trim(),
        cancha_id: String(canchaId).trim(),
        cliente_id: String(clienteId).trim(),
        lluvia: esVerdadero(lluvia),
      }));

    return NextResponse.json({ canchas, clientes, reservas });
  } catch (error: unknown) {
    const mensaje = error instanceof Error ? error.message : String(error);
    console.error("Error en GET /api/reservas:", mensaje);
    return NextResponse.json(
      { error: `Error al consultar Google Sheets: ${mensaje}` },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fecha = String(body.fecha || "").trim();
    const hora = String(body.hora || "").trim();
    const canchaId = String(body.cancha_id || "").trim();
    const clienteNombre = String(body.cliente_nombre || "").trim();
    const lluvia = Boolean(body.lluvia);

    if (!fecha || !hora || !canchaId || !clienteNombre) {
      return NextResponse.json(
        { error: "Completa fecha, hora, cancha y quién reserva" },
        { status: 400 },
      );
    }

    const { sheets, spreadsheetId } = getSheetsClient();

    const [resReservas, resClientes] = await Promise.all([
      sheets.spreadsheets.values.get({ spreadsheetId, range: "RESERVAS!A2:E" }),
      sheets.spreadsheets.values.get({ spreadsheetId, range: "CLIENTE!A2:B" }),
    ]);

    const filasReservas = resReservas.data.values ?? [];
    const duplicada = filasReservas.some(
      (row) =>
        String(row[0] || "").trim() === fecha &&
        String(row[1] || "").trim() === hora &&
        String(row[2] || "").trim() === canchaId,
    );

    if (duplicada) {
      return NextResponse.json(
        { error: "Esa cancha ya está reservada en esa fecha y horario" },
        { status: 409 },
      );
    }

    const filasClientes = resClientes.data.values ?? [];
    let clienteId = "";

    const clienteExistente = filasClientes.find(
      (row) =>
        String(row[1] || "")
          .trim()
          .toLowerCase() === clienteNombre.toLowerCase(),
    );

    if (clienteExistente) {
      clienteId = String(clienteExistente[0]).trim();
    } else {
      const maxId = filasClientes.reduce((acc, row) => {
        const num = Number(row[0]);
        return Number.isFinite(num) && num > acc ? num : acc;
      }, 0);
      clienteId = String(maxId + 1);

      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: "CLIENTE!A:B",
        valueInputOption: "USER_ENTERED",
        requestBody: {
          values: [[clienteId, clienteNombre]],
        },
      });
    }

    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: "RESERVAS!A:E",
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[fecha, hora, canchaId, clienteId, lluvia ? "TRUE" : "FALSE"]],
      },
    });

    return NextResponse.json(
      { ok: true, cliente_id: clienteId },
      { status: 201 },
    );
  } catch (error: unknown) {
    const mensaje = error instanceof Error ? error.message : String(error);
    console.error("Error en POST /api/reservas:", mensaje);
    return NextResponse.json(
      { error: `Error al guardar reserva: ${mensaje}` },
      { status: 500 },
    );
  }
}
