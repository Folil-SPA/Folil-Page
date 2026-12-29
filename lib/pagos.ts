// Portal de pagos. El cobro lo hace la función atlas-pagos de Atlas; aquí solo se muestra y se lleva a Webpay.
const FUNCION = process.env.NEXT_PUBLIC_PAGOS_URL ?? "https://shtapocaestpzknfmzfy.supabase.co/functions/v1/atlas-pagos";

export type Estado = "iniciado" | "por_confirmar" | "pagado" | "rechazado" | "anulado" | "vencido" | "fallido";
export interface Pago {
  prueba: boolean;
  detalle: string;
  monto: number;
  orden: string;
  estado: Estado;
  se_puede_pagar: boolean;
  pagado_at: string | null;
  codigo_autorizacion: string | null;
  tipo_pago: string;
  cuotas: number | null;
  tarjeta: string | null;
  periodo_desde: string | null;
  periodo_hasta: string | null;
  volver: string | null;
}

async function llamar<T>(cuerpo: Record<string, string>): Promise<T> {
  let r: Response;
  try {
    r = await fetch(FUNCION, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  } catch {
    throw new Error("No pudimos conectarnos. Revisa tu conexión y vuelve a intentarlo.");
  }
  const datos = await r.json().catch(() => null);
  if (!r.ok || !datos) throw new Error(typeof datos?.error === "string" ? datos.error : "No pudimos cargar el pago. Inténtalo de nuevo.");
  return datos as T;
}

export const verPago = (pago: string) => llamar<Pago>({ accion: "ver", pago });
export const crearPrueba = (llave: string) => llamar<{ pago: string }>({ accion: "probar", llave });

/** Abre Webpay, que recibe el token por POST. */
export async function irAWebpay(pago: string) {
  const { token, url } = await llamar<{ token: string; url: string }>({ accion: "pagar", pago });
  const form = document.createElement("form");
  form.method = "POST";
  form.action = url;
  const campo = document.createElement("input");
  campo.type = "hidden";
  campo.name = "token_ws";
  campo.value = token;
  form.append(campo);
  document.body.append(form);
  form.submit();
}

const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const dia = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const hora = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeStyle: "short", timeZone: "America/Santiago" });
export const formatoClp = (n: number) => clp.format(n);

/** Datos que Transbank pide mostrar al terminar el pago. */
export const filasComprobante = (p: Pago): [string, string][] => [
  ["Comercio", "Folil Labs · Atlas"],
  ["Detalle", p.detalle],
  ["Total pagado", `${clp.format(p.monto)} CLP, IVA incluido`],
  ["Acceso", `${dia.format(new Date(p.periodo_desde + "T12:00:00Z"))} al ${dia.format(new Date(p.periodo_hasta + "T12:00:00Z"))}`],
  ["Orden de compra", p.orden],
  ["Fecha", `${hora.format(new Date(p.pagado_at!))} (hora de Chile)`],
  ["Código de autorización", p.codigo_autorizacion ?? "—"],
  ["Tipo de pago", p.tipo_pago],
  ["Cuotas", String(p.cuotas ?? 0)],
  ["Tarjeta", p.tarjeta ? `Terminada en ${p.tarjeta}` : "—"],
];

/** Resultado de un intento que no terminó en un pago. */
export function aviso(p: Pago): { titulo: string; texto: string } | null {
  switch (p.estado) {
    case "rechazado": return { titulo: "El pago fue rechazado", texto: `Orden de compra ${p.orden} rechazada. Puede deberse a un error en los datos de la tarjeta, a falta de saldo o a que la tarjeta no está habilitada para compras en línea. No se hizo ningún cobro.` };
    case "anulado": return { titulo: "Anulaste el pago", texto: "No se hizo ningún cobro. Puedes intentarlo de nuevo cuando quieras." };
    case "vencido": return { titulo: "Se acabó el tiempo para pagar", texto: "Webpay cerró el formulario y no se hizo ningún cobro." };
    case "fallido": return { titulo: "No pudimos abrir Webpay", texto: "No se hizo ningún cobro. Inténtalo de nuevo en un momento." };
    case "por_confirmar": return { titulo: "Estamos confirmando tu pago", texto: `Transbank todavía no nos confirma la orden ${p.orden}. No pagues de nuevo: vuelve a abrir esta página en unos minutos.` };
    default: return null;
  }
}
