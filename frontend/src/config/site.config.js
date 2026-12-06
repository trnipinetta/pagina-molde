export const negocio = {
  nombre: 'Norte Estudio',
  descripcion: 'Diseñamos una página clara y atractiva para mostrar lo que hacés, llegar a más personas y recibir consultas.',
  marca: {
    nombreCorto: 'norte',
    simbolo: 'n.',
    sufijo: '.',
    logoImagen: ''
  },
  colores: {
    principal: '#596949',
    principalSuave: '#f3f5ef',
    secundario: '#f7f6f1',
    superficie: '#e9e9df',
    acento: '#c87550',
    texto: '#20231e',
    textoSuave: '#77796f',
    borde: '#deded5'
  },
  tipografia: {
    cuerpo: "'DM Sans', sans-serif",
    titulos: "'Manrope', sans-serif"
  },
  meta: {
    titulo: 'Norte — Estudio creativo',
    descripcion: 'Una plantilla creativa para darle forma a tu próximo gran proyecto.'
  },
  contacto: {
    whatsapp: '5491100000000',
    mensajeWhatsApp: 'Hola, quiero consultar por mi página web.',
    correo: 'hola@tumarca.com',
    ubicacion: 'Buenos Aires, Argentina',
    mapa: '',
    redes: [
      { nombre: 'Instagram', url: 'https://instagram.com/tuempresa' },
      { nombre: 'Facebook', url: 'https://facebook.com/tuempresa' }
    ]
  },
  secciones: {
    turnos: true
  },
  textos: {
    navegacion: {
      servicios: 'Servicios',
      turnos: 'Turnos',
      galeria: 'Galería',
      incluido: 'Incluido',
      consultar: 'Consultar'
    },
    portada: {
      etiqueta: 'Tu negocio, también online',
      tituloLineas: ['Tu negocio', 'merece una web'],
      destacado: 'a su medida.',
      botonTurnos: 'Reservar un turno',
      botonWhatsApp: 'Consultar por WhatsApp',
      bajar: 'Bajá un poco',
      arte: {
        ariaLabel: 'Composición gráfica abstracta',
        textoSuperior: 'EST. 2024',
        textoInferior: 'CREATIVIDAD CON DIRECCIÓN',
        selloSuperior: 'BUENAS',
        selloCentro: 'IDEAS',
        selloInferior: 'POR ACÁ ↗',
        indice: '01 — 03'
      }
    },
    presentacion: {
      etiqueta: 'UNA PÁGINA PENSADA PARA VOS',
      titulo: 'Mostrá lo mejor de',
      lineaSiguiente: 'tu negocio',
      destacado: 'al mundo.',
      descripcion: 'Adaptamos el diseño a tu rubro y a la identidad de tu marca. Presentá tus productos o servicios, compartí tus redes y facilitá que tus clientes te encuentren y se pongan en contacto.',
      enlace: 'Conocé más sobre nosotros'
    },
    servicios: {
      etiqueta: 'TU NEGOCIO, EN PRIMER PLANO',
      titulo: 'Todo lo que ofrecés,',
      destacado: 'en un solo lugar.',
      nota: 'Presentá tus productos y servicios de forma simple y atractiva.'
    },
    turnos: {
      etiqueta: 'RESERVÁ EN UN MINUTO',
      titulo: 'Elegí día y hora,',
      destacado: 'nosotros te esperamos.',
      nota: 'Turnos según el horario de atención del negocio.',
      pistaCalendario: 'Elegí un día; los horarios dependen de la agenda del negocio.',
      horariosDisponibles: 'HORARIOS DISPONIBLES',
      formularioTitulo: 'Dejanos tus datos'
    },
    galeria: {
      etiqueta: 'UNA MUESTRA DE TU MARCA',
      titulo: 'Una imagen también',
      destacado: 'cuenta tu historia.',
      nota: 'Sumamos fotos de tu negocio, productos o trabajos.'
    },
    incluido: {
      etiqueta: 'SIN SORPRESAS',
      titulo: 'Incluido',
      destacado: 'en el precio.',
      descripcion: 'Todo lo necesario para que tu negocio tenga una presencia profesional en internet.'
    },
    contacto: {
      etiqueta: '¿EMPEZAMOS?',
      titulo: 'Tu negocio online',
      lineaSiguiente: 'empieza con un',
      destacado: 'hola.',
      botonWhatsApp: 'Escribinos por WhatsApp'
    },
    pie: {
      ubicacion: 'Ubicación',
      agenda: 'Agenda del dueño'
    }
  },
  servicios: [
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
  ],
  galeria: [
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
  ],
  incluido: [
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
  ]
};

export const siteTheme = {
  '--paper': negocio.colores.secundario,
  '--paper-soft': negocio.colores.superficie,
  '--ink': negocio.colores.texto,
  '--green': negocio.colores.principal,
  '--green-soft': negocio.colores.principalSuave,
  '--accent': negocio.colores.acento,
  '--muted': negocio.colores.textoSuave,
  '--line': negocio.colores.borde,
  '--font-body': negocio.tipografia.cuerpo,
  '--font-heading': negocio.tipografia.titulos
};
