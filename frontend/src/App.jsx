import { Fragment, useEffect, useState } from 'react';
import Brand from './Brand.jsx';
import BookingCalendar from './BookingCalendar.jsx';
import { negocio, siteTheme } from './config/site.config.js';

const { contacto, colores } = negocio;
const numeroWhatsApp = String(contacto.whatsapp || '').replace(/\D/g, '');
const whatsappUrl = numeroWhatsApp
  ? `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(contacto.mensajeWhatsApp || '')}`
  : '';
const mapaUrl = contacto.mapa || (
  contacto.ubicacion
    ? `https://maps.google.com/?q=${encodeURIComponent(contacto.ubicacion)}`
    : ''
);
function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M4.167 10h11.666M10 4.167 15.833 10 10 15.833" />
    </svg>
  );
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { textos, servicios, galeria, incluido, secciones } = negocio;
  const redes = contacto.redes.filter((red) => red.url);

  useEffect(() => {
    document.title = negocio.meta.titulo;
    const description = document.querySelector('meta[name="description"]');
    const themeColor = document.querySelector('meta[name="theme-color"]');

    if (description) {
      description.setAttribute('content', negocio.meta.descripcion);
    }
    if (themeColor) {
      themeColor.setAttribute('content', colores.secundario);
    }
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="site-shell" style={siteTheme}>
      <header className="site-header">
        <Brand
          href="#inicio"
          ariaLabel={`${negocio.nombre}, inicio`}
          onClick={closeMenu}
        />

        <button
          className={`menu-toggle ${menuOpen ? 'is-open' : ''}`}
          type="button"
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span />
          <span />
        </button>

        <nav id="main-navigation" className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Navegación principal">
          {servicios.length > 0 && (
            <a href="#servicios" onClick={closeMenu}>{textos.navegacion.servicios}</a>
          )}
          {secciones.turnos && (
            <a href="#turnos" onClick={closeMenu}>{textos.navegacion.turnos}</a>
          )}
          {galeria.length > 0 && (
            <a href="#galeria" onClick={closeMenu}>{textos.navegacion.galeria}</a>
          )}
          {incluido.length > 0 && (
            <a href="#incluido" onClick={closeMenu}>{textos.navegacion.incluido}</a>
          )}
          <a className="nav-contact" href="#contacto" onClick={closeMenu}>
            {textos.navegacion.consultar} <ArrowIcon />
          </a>
        </nav>
      </header>

      <main>
        <section className="hero section-wrap" id="inicio">
          <div className="hero-copy">
            <div className="eyebrow"><span />{textos.portada.etiqueta}</div>
            <h1>
              {textos.portada.tituloLineas.map((line, index) => (
                <Fragment key={`${index}-${line}`}>
                  {index > 0 && <br />}
                  {line}
                </Fragment>
              ))}
              <br /><span>{textos.portada.destacado}</span>
            </h1>
            <p className="hero-description">{negocio.descripcion}</p>
            <div className="hero-actions">
              {secciones.turnos && (
                <a className="button button-dark" href="#turnos">
                  {textos.portada.botonTurnos} <ArrowIcon />
                </a>
              )}
              {whatsappUrl && (
                <a
                  className={secciones.turnos ? 'text-link' : 'button button-dark'}
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {textos.portada.botonWhatsApp}
                </a>
              )}
            </div>
          </div>

          <div
            className="hero-art"
            aria-label={textos.portada.arte.ariaLabel}
            role="img"
          >
            <div className="art-sun" />
            <div className="art-arch">
              <div className="arch-inner" />
            </div>
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-caption">
              <span>{textos.portada.arte.textoSuperior}</span>
              <span>{textos.portada.arte.textoInferior}</span>
            </div>
            <div className="art-sticker">
              <span>{textos.portada.arte.selloSuperior}</span>
              <strong>{textos.portada.arte.selloCentro}</strong>
              <span>{textos.portada.arte.selloInferior}</span>
            </div>
            <div className="art-index">{textos.portada.arte.indice}</div>
          </div>

          <a
            className="scroll-cue"
            href={servicios.length > 0 ? '#servicios' : secciones.turnos ? '#turnos' : galeria.length > 0 ? '#galeria' : '#contacto'}
          >
            <span />{textos.portada.bajar}
          </a>
        </section>

        <section className="intro-band" id="nosotros">
          <div className="section-wrap intro-content">
            <p className="section-kicker">{textos.presentacion.etiqueta}</p>
            <h2>
              {textos.presentacion.titulo}<br />
              {textos.presentacion.lineaSiguiente} <span>{textos.presentacion.destacado}</span>
            </h2>
            <div className="intro-bottom">
              <p>{textos.presentacion.descripcion}</p>
              <a
                className="round-link"
                href="#contacto"
                aria-label={textos.presentacion.enlace}
              >
                <ArrowIcon />
              </a>
            </div>
          </div>
        </section>

        {servicios.length > 0 && (
          <section className="services-section section-wrap" id="servicios">
            <div className="section-heading">
              <div>
                <p className="section-kicker">{textos.servicios.etiqueta}</p>
                <h2>
                  {textos.servicios.titulo}<br />
                  <span>{textos.servicios.destacado}</span>
                </h2>
              </div>
              <p className="heading-note">{textos.servicios.nota}</p>
            </div>
            <div className="service-list">
              {servicios.map((service) => (
                <article className="service-card" key={service.number || service.title}>
                  <span className="service-number">{service.number}</span>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                  <span className="service-arrow"><ArrowIcon /></span>
                </article>
              ))}
            </div>
          </section>
        )}

        {secciones.turnos && <BookingCalendar copy={textos.turnos} />}

        {galeria.length > 0 && (
          <section className="gallery-section" id="galeria">
            <div className="section-wrap">
              <div className="section-heading">
                <div>
                  <p className="section-kicker">{textos.galeria.etiqueta}</p>
                  <h2>
                    {textos.galeria.titulo}<br />
                    <span>{textos.galeria.destacado}</span>
                  </h2>
                </div>
                <p className="heading-note">{textos.galeria.nota}</p>
              </div>
              <div className="gallery-grid">
                {galeria.map((item, index) => (
                  <figure
                    className={`gallery-card gallery-card-${(index % 3) + 1}`}
                    key={item.title}
                  >
                    <img src={item.image} alt={item.alt} loading="lazy" />
                    <figcaption>
                      <span>{item.category}</span>
                      <strong>{item.title}</strong>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        {incluido.length > 0 && (
          <section className="included-section section-wrap" id="incluido">
            <div className="included-intro">
              <p className="section-kicker">{textos.incluido.etiqueta}</p>
              <h2>
                {textos.incluido.titulo}<br />
                <span>{textos.incluido.destacado}</span>
              </h2>
              <p>{textos.incluido.descripcion}</p>
            </div>
            <ul className="inclusion-list">
              {incluido.map((item) => (
                <li key={item}><span aria-hidden="true">✓</span>{item}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="contact-section" id="contacto">
          <div className="section-wrap contact-content">
            <p className="section-kicker">{textos.contacto.etiqueta}</p>
            <h2>
              {textos.contacto.titulo}<br />
              {textos.contacto.lineaSiguiente} <span>{textos.contacto.destacado}</span>
            </h2>
            <div className="contact-actions">
              {whatsappUrl && (
                <a className="button button-light" href={whatsappUrl} target="_blank" rel="noreferrer">
                  {textos.contacto.botonWhatsApp} <ArrowIcon />
                </a>
              )}
              {contacto.correo && (
                <a className="contact-email" href={`mailto:${contacto.correo}`}>
                  {contacto.correo}
                </a>
              )}
            </div>
            <span className="contact-decoration" aria-hidden="true">{negocio.marca.simbolo}</span>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <Brand href="#inicio" className="footer-brand" />
        {contacto.ubicacion && (
          <div className="footer-location">
            <span>{textos.pie.ubicacion}</span>
            {mapaUrl ? (
              <a href={mapaUrl} target="_blank" rel="noreferrer">{contacto.ubicacion}</a>
            ) : (
              <span>{contacto.ubicacion}</span>
            )}
          </div>
        )}
        {redes.length > 0 && (
          <div className="footer-socials" aria-label="Redes sociales">
            {redes.map((red) => (
              <a href={red.url} target="_blank" rel="noreferrer" key={red.nombre}>
                {red.nombre}
              </a>
            ))}
          </div>
        )}
        <a className="admin-footer-link" href="/admin">{textos.pie.agenda}</a>
        {contacto.correo && (
          <a href={`mailto:${contacto.correo}`}>{contacto.correo}</a>
        )}
        <span className="copyright">© {new Date().getFullYear()} {negocio.nombre}.</span>
      </footer>
    </div>
  );
}
