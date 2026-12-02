import { NextResponse } from "next/server";
import { google } from "googleapis";

export async function GET() {
  const spreadsheetId = process.env.SPREADSHEET_ID;
  const clientEmail = process.env.GOOGLE_SHEETS_CLIENT_EMAIL;
  const privateKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY?.replace(
    /\\n/g,
    "\n",
  );

  if (!spreadsheetId || !clientEmail || !privateKey) {
    return NextResponse.json(
      {
        error:
          "Faltan variables de entorno (SPREADSHEET_ID, GOOGLE_SHEETS_CLIENT_EMAIL o GOOGLE_SHEETS_PRIVATE_KEY)",
      },
      { status: 500 },
    );
  }

  try {
    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: clientEmail,
        private_key: privateKey,
      },
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    const sheets = google.sheets({ version: "v4", auth });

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
        tiene_techo: ["TRUE", "SI", "SÍ", "1"].includes(
          String(tieneTecho || "")
            .trim()
            .toUpperCase(),
        ),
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
        lluvia: ["TRUE", "SI", "SÍ", "1"].includes(
          String(lluvia || "")
            .trim()
            .toUpperCase(),
        ),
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
