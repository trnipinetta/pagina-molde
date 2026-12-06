import { negocio } from './config/site.config.js';

export default function Brand({ href, className = '', ariaLabel, onClick }) {
  const classes = ['brand', className].filter(Boolean).join(' ');

  return (
    <a
      className={classes}
      href={href}
      aria-label={ariaLabel || `${negocio.nombre}, inicio`}
      onClick={onClick}
    >
      {negocio.marca.logoImagen ? (
        <img className="brand-logo-image" src={negocio.marca.logoImagen} alt="" />
      ) : (
        <span className="brand-mark">{negocio.marca.simbolo}</span>
      )}
      {(negocio.marca.nombreCorto || negocio.marca.sufijo) && (
        <span>
          {negocio.marca.nombreCorto}
          <span className="brand-period">{negocio.marca.sufijo}</span>
        </span>
      )}
    </a>
  );
}
