import { useEffect, useState } from 'react';

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const services = [
  {
    number: '01',
    title: 'Identidad de marca',
    description: 'Una imagen auténtica, reconocible y coherente con lo que querés transmitir.'
  },
  {
    number: '02',
    title: 'Diseño web',
    description: 'Sitios claros y atractivos que convierten visitas en nuevas oportunidades.'
  },
  {
    number: '03',
    title: 'Contenido digital',
    description: 'Ideas y piezas visuales para conectar con tu comunidad todos los días.'
  }
];

const inclusions = [
  'Diseño web adaptable a tu negocio',
  'Adaptación de colores y tipografías',
  'Incorporación del logo de tu empresa',
  'Página de inicio',
  'Descripción de tu negocio',
  'Sección de productos o servicios',
  'Galería de imágenes',
  'Información de contacto',
  'Botón directo a WhatsApp',
  'Enlaces a redes sociales',
  'Ubicación de tu negocio',
  'Diseño responsive: celular, tablet y PC',
  'Publicación de la página web'
];

const gallery = [
  {
    title: 'Un espacio para disfrutar',
    category: 'Gastronomía',
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=85',
    alt: 'Interior cálido de un restaurante listo para recibir clientes'
  },
  {
    title: 'Cada detalle cuenta',
    category: 'Estilo y diseño',
    image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85',
    alt: 'Prendas y accesorios exhibidos en una tienda'
  },
  {
    title: 'Hecho con dedicación',
    category: 'Productos',
    image: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1000&q=85',
    alt: 'Alimentos frescos presentados sobre una mesa'
  }
];

const contact = {
  whatsapp: '5491100000000',
  email: 'hola@tumarca.com',
  location: 'Buenos Aires, Argentina',
  mapUrl: 'https://maps.google.com/?q=Buenos+Aires%2C+Argentina',
  instagram: 'https://instagram.com/tuempresa',
  facebook: 'https://facebook.com/tuempresa'
};

const whatsappUrl = `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent('Hola, quiero consultar por mi página web.')}`;

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M4.167 10h11.666M10 4.167 15.833 10 10 15.833" />
    </svg>
  );
}

export default function App() {
  const [apiStatus, setApiStatus] = useState('Conectando');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    fetch(`${apiUrl}/health`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`La API respondió con estado ${response.status}`);
        }
        return response.json();
      })
      .then((data) => setApiStatus(data.status === 'ok' ? 'En línea' : 'Respuesta inesperada'))
      .catch(() => setApiStatus('Sin conexión'));
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Norte, inicio" onClick={closeMenu}>
          <span className="brand-mark">n.</span>
          <span>norte<span className="brand-period">.</span></span>
        </a>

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
          <a href="#servicios" onClick={closeMenu}>Servicios</a>
          <a href="#galeria" onClick={closeMenu}>Galería</a>
          <a href="#incluido" onClick={closeMenu}>Incluido</a>
          <a className="nav-contact" href="#contacto" onClick={closeMenu}>
            Consultar <ArrowIcon />
          </a>
        </nav>
      </header>

      <main>
        <section className="hero section-wrap" id="inicio">
          <div className="hero-copy">
            <div className="eyebrow"><span /> Tu negocio, también online</div>
            <h1>Tu negocio<br />merece una web<br /><span>a su medida.</span></h1>
            <p className="hero-description">
              Diseñamos una página clara y atractiva para mostrar lo que hacés, llegar a más personas y recibir consultas.
            </p>
            <div className="hero-actions">
              <a className="button button-dark" href={whatsappUrl} target="_blank" rel="noreferrer">Consultar por WhatsApp <ArrowIcon /></a>
              <a className="text-link" href="#incluido">Ver qué incluye</a>
            </div>
          </div>

          <div className="hero-art" aria-label="Composición gráfica abstracta" role="img">
            <div className="art-sun" />
            <div className="art-arch">
              <div className="arch-inner" />
            </div>
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-caption">
              <span>EST. 2024</span>
              <span>CREATIVIDAD CON DIRECCIÓN</span>
            </div>
            <div className="art-sticker"><span>BUENAS</span><strong>IDEAS</strong><span>POR ACÁ ↗</span></div>
            <div className="art-index">01 — 03</div>
          </div>

          <a className="scroll-cue" href="#servicios"><span /> Bajá un poco</a>
        </section>

        <section className="intro-band" id="nosotros">
          <div className="section-wrap intro-content">
            <p className="section-kicker">UNA PÁGINA PENSADA PARA VOS</p>
            <h2>Mostrá lo mejor de<br />tu negocio <span>al mundo.</span></h2>
            <div className="intro-bottom">
              <p>Adaptamos el diseño a tu rubro y a la identidad de tu marca. Presentá tus productos o servicios, compartí tus redes y facilitá que tus clientes te encuentren y se pongan en contacto.</p>
              <a className="round-link" href="#contacto" aria-label="Conocé más sobre nosotros"><ArrowIcon /></a>
            </div>
          </div>
        </section>

        <section className="services-section section-wrap" id="servicios">
          <div className="section-heading">
            <div>
              <p className="section-kicker">TU NEGOCIO, EN PRIMER PLANO</p>
              <h2>Todo lo que ofrecés,<br /><span>en un solo lugar.</span></h2>
            </div>
            <p className="heading-note">Presentá tus productos y servicios<br />de forma simple y atractiva.</p>
          </div>
          <div className="service-list">
            {services.map((service) => (
              <article className="service-card" key={service.number}>
                <span className="service-number">{service.number}</span>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
                <span className="service-arrow"><ArrowIcon /></span>
              </article>
            ))}
          </div>
        </section>

        <section className="gallery-section" id="galeria">
          <div className="section-wrap">
            <div className="section-heading">
              <div>
                <p className="section-kicker">UNA MUESTRA DE TU MARCA</p>
                <h2>Una imagen también<br /><span>cuenta tu historia.</span></h2>
              </div>
              <p className="heading-note">Sumamos fotos de tu negocio,<br />productos o trabajos.</p>
            </div>
            <div className="gallery-grid">
              {gallery.map((item, index) => (
                <figure className={`gallery-card gallery-card-${index + 1}`} key={item.title}>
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

        <section className="included-section section-wrap" id="incluido">
          <div className="included-intro">
            <p className="section-kicker">SIN SORPRESAS</p>
            <h2>Incluido<br />en el <span>precio.</span></h2>
            <p>Todo lo necesario para que tu negocio tenga una presencia profesional en internet.</p>
          </div>
          <ul className="inclusion-list">
            {inclusions.map((item) => (
              <li key={item}><span aria-hidden="true">✓</span>{item}</li>
            ))}
          </ul>
        </section>

        <section className="contact-section" id="contacto">
          <div className="section-wrap contact-content">
            <p className="section-kicker">¿EMPEZAMOS?</p>
            <h2>Tu negocio online<br />empieza con un <span>hola.</span></h2>
            <div className="contact-actions">
              <a className="button button-light" href={whatsappUrl} target="_blank" rel="noreferrer">Escribinos por WhatsApp <ArrowIcon /></a>
              <a className="contact-email" href={`mailto:${contact.email}`}>{contact.email}</a>
            </div>
            <span className="contact-decoration" aria-hidden="true">n.</span>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#inicio"><span className="brand-mark">n.</span><span>norte<span className="brand-period">.</span></span></a>
        <div className="footer-location">
          <span>Ubicación</span>
          <a href={contact.mapUrl} target="_blank" rel="noreferrer">{contact.location}</a>
        </div>
        <div className="footer-socials" aria-label="Redes sociales">
          <a href={contact.instagram} target="_blank" rel="noreferrer">Instagram</a>
          <a href={contact.facebook} target="_blank" rel="noreferrer">Facebook</a>
        </div>
        <div className="footer-status">
          <span className={`api-dot ${apiStatus === 'En línea' ? 'is-online' : ''}`} />
          API {apiStatus}
        </div>
        <a href={`mailto:${contact.email}`}>{contact.email}</a>
        <span className="copyright">© {new Date().getFullYear()} norte.</span>
      </footer>
    </>
  );
}
