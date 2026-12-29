"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { aviso, crearPrueba, filasComprobante, formatoClp, irAWebpay, verPago, type Pago } from "@/lib/pagos";
import s from "./PortalPagos.module.css";

const ATLAS = "https://atlas-folil.vercel.app";
const mensaje = (e: unknown) => (e instanceof Error ? e.message : "Algo falló. Inténtalo de nuevo.");

/** Portal de pagos de Folil Labs: ?pago= abre un pago iniciado en Atlas; ?prueba= crea uno de prueba para Transbank. */
export default function PortalPagos() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("pago");
  const llave = params.get("prueba");
  const [pago, setPago] = useState<Pago | null>(null);
  const [error, setError] = useState("");
  const [yendo, setYendo] = useState(false);

  useEffect(() => {
    let vigente = true;
    if (id) verPago(id).then((p) => { if (vigente) { setPago(p); setError(""); } }, (e) => { if (vigente) setError(mensaje(e)); });
    // Al volver atrás desde Webpay, el navegador puede mostrar la página guardada: se carga de nuevo.
    const alVolver = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload(); };
    window.addEventListener("pageshow", alVolver);
    return () => { vigente = false; window.removeEventListener("pageshow", alVolver); };
  }, [id]);

  async function pagar() {
    setYendo(true);
    setError("");
    try {
      await irAWebpay(id!);
    } catch (e) {
      setError(mensaje(e));
      setYendo(false);
    }
  }

  async function probar() {
    setYendo(true);
    setError("");
    try {
      const { pago } = await crearPrueba(llave!);
      router.replace(`/pagos?pago=${pago}`);
    } catch (e) {
      setError(mensaje(e));
    }
    setYendo(false);
  }

  const resultado = pago && aviso(pago);
  return (
    <div className={s.portal}>
      <header className={s.cabecera}>
        <a href="/" className="brand" aria-label="Folil Labs · Inicio"><img src="/logos/logo-white.svg" alt="" width="38" height="44" /><span>Folil<span className="brand-labs"> Labs</span></span></a>
        <span className={s.etiqueta}>Portal de pagos</span>
      </header>
      <main className={s.contenido}>
        {pago?.estado === "pagado" ? (
          <section className={s.tarjeta} aria-labelledby="titulo">
            <h1 id="titulo">{pago.prueba ? "Pago de prueba aprobado" : "Pago aprobado"}</h1>
            <p className={s.nota}>{pago.prueba ? "No se cobró dinero." : "Gracias. También te enviamos esta confirmación por correo."}</p>
            <dl className={s.datos}>
              {filasComprobante(pago).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <div className={s.acciones}>
              {pago.volver && <a className="btn btn-primary" href={pago.volver}>Volver a Atlas</a>}
              <button type="button" className="btn btn-secondary" onClick={() => window.print()}>Imprimir o guardar</button>
            </div>
          </section>
        ) : pago ? (
          <section className={s.tarjeta} aria-labelledby="titulo">
            {resultado && <div role="status" className={s.aviso}><strong>{resultado.titulo}</strong><p>{resultado.texto}</p></div>}
            <h1 id="titulo">Tu plan de Atlas</h1>
            <p className={s.nota}>Atlas es un producto de Folil Labs. Pagas mes a mes: no hacemos cobros automáticos.</p>
            <dl className={s.resumen}>
              <div><dt>{pago.detalle}</dt><dd>IVA incluido</dd></div>
              <div className={s.total}><dt>Total</dt><dd>{formatoClp(pago.monto)}</dd></div>
            </dl>
            {pago.prueba && <p className={s.prueba}>Modo de prueba: usa solo las tarjetas de prueba de Transbank. No se cobra dinero.</p>}
            {error && <p role="alert" className={s.error}>{error}</p>}
            <div className={s.acciones}>
              {pago.se_puede_pagar && <button type="button" className="btn btn-primary" disabled={yendo} onClick={pagar}>{yendo ? "Abriendo Webpay…" : resultado ? "Intentar de nuevo con Webpay" : `Pagar ${formatoClp(pago.monto)} con Webpay`}</button>}
              {pago.volver && <a className="btn btn-secondary" href={pago.volver}>Volver a Atlas</a>}
            </div>
            {!pago.se_puede_pagar && pago.estado !== "por_confirmar" && <p className={s.nota}>Este enlace ya no sirve para pagar. Vuelve a Atlas e inicia el pago de nuevo.</p>}
            <p className={s.pie}>Tarjetas de crédito, débito y prepago, a través de Webpay de Transbank. Folil Labs no recibe ni guarda los datos de tu tarjeta.</p>
          </section>
        ) : id && !error ? (
          <p role="status" className={s.nota}>Cargando tu pago…</p>
        ) : (
          <section className={s.tarjeta} aria-labelledby="titulo">
            <h1 id="titulo">{llave ? "Prueba del portal de pagos" : "Paga desde tu cuenta de Atlas"}</h1>
            <p className={s.nota}>{llave ? "Este enlace crea una compra de prueba de un mes de Atlas y la paga con Webpay en el ambiente de integración. No se cobra dinero." : "Para pagar tu plan, entra a Atlas y presiona el botón de pago en tu suscripción. Te traeremos aquí con el detalle listo."}</p>
            {error && <p role="alert" className={s.error}>{error}</p>}
            <div className={s.acciones}>
              {llave && !id
                ? <button type="button" className="btn btn-primary" disabled={yendo} onClick={probar}>{yendo ? "Creando la compra…" : "Crear compra de prueba"}</button>
                : <a className="btn btn-primary" href={`${ATLAS}/suscripcion`}>Ir a Atlas</a>}
            </div>
          </section>
        )}
      </main>
      <footer className={s.cierre}>Folil Labs SpA · Santiago, Chile · <a href="mailto:contacto@folillabs.com">contacto@folillabs.com</a> · <a href="/privacidad.html">Privacidad</a></footer>
    </div>
  );
}
