import {useEffect, useRef, useState} from 'react';
import {Search, Menu, Users, ShoppingCart, LogOut, MapPin, ArrowUpRight, ArrowRight, PackageCheck, ChevronRight, X, Laptop, Gamepad2, Monitor, Cpu} from 'lucide-react';
import Commerce from './Commerce';
import SalesHistory from './SalesHistory';
import {ProductImage} from './loading';
import {api} from './api';

const featuredCategories = [
  {name: 'Notebooks', icon: Laptop, detail: 'Equipos portátiles'},
  {name: 'Gaming', icon: Gamepad2, detail: 'Accesorios y periféricos'},
  {name: 'Monitores', icon: Monitor, detail: 'Pantallas para tu equipo'},
  {name: 'Componentes', icon: Cpu, detail: 'Piezas para armar tu PC'},
];
const heroSlides = [
  {title: 'Notebooks para estudio y trabajo', copy: 'Compara equipos, precios y disponibilidad.', category: 'Notebooks', sku: 'PFA001', name: 'Notebook Lenovo IdeaPad', action: 'Ver notebooks'},
  {title: 'Componentes para armar tu PC', copy: 'Encuentra tarjetas gráficas, procesadores y otras piezas.', category: 'Componentes', sku: 'PFA017', name: 'Tarjeta gráfica ASUS RTX 4060', action: 'Ver componentes'},
  {title: 'Monitores para tu escritorio', copy: 'Compara pantallas disponibles en el catálogo.', category: 'Monitores', sku: 'PFA045', name: 'Monitor Samsung', action: 'Ver monitores'},
];
const heroInterval = 6000;

export default function Storefront({user, page, setPage, onLogout, onRequestLogin, onSessionExpired, orders, authDialog}) {
  const [search, setSearch] = useState(''), [category, setCategory] = useState('');
  const [categories, setCategories] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false), [count, setCount] = useState(0), [slide, setSlide] = useState(0);
  const heroRef = useRef(null);
  const inPerson = user?.rol === 'VENDEDOR';
  const firstName = user?.nombre.split(' ')[0];
  const showHero = page === 'catalogo' && !search && !category;
  const canRotate = showHero && !authDialog;

  useEffect(() => {
    const controller = new AbortController();
    api('/categorias', {signal: controller.signal}).then(setCategories).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!canRotate) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = window.setInterval(() => {
      if (reducedMotion.matches || document.hidden || heroRef.current?.matches(':hover, :focus-within')) return;
      setSlide(current => (current + 1) % heroSlides.length);
    }, heroInterval);
    return () => window.clearInterval(timer);
  }, [canRotate, slide]);

  function browse(nextCategory = '') {
    setCategory(nextCategory); setSearch(''); setPage('catalogo'); setMenuOpen(false);
    requestAnimationFrame(() => document.getElementById('productos')?.scrollIntoView({behavior: 'smooth', block: 'start'}));
  }
  function viewCart() {
    setPage('catalogo'); requestAnimationFrame(() => document.getElementById('carrito')?.scrollIntoView({behavior: 'smooth', block: 'center'}));
  }
  return <div className="storefront" data-role={user?.rol ?? 'CLIENTE'}>
    <div className="store-utility"><a href="#store-location"><MapPin size={13}/> Sucursal Antofagasta</a><span className="utility-demo">Tienda de demostración</span></div>
    <header className="store-header"><div className="store-header-inner">
      <button className="store-brand" onClick={() => {setPage('catalogo');setSearch('');setCategory('');window.scrollTo({top: 0, behavior: 'smooth'});}} aria-label="PC Factory, inicio"><img src="/images/brand/pc-factory-logo.svg" alt="" width="912" height="253"/></button>
      <div className="category-menu-wrap"><button className="store-nav categories-toggle" onClick={() => setMenuOpen(v => !v)} aria-expanded={menuOpen} aria-controls="category-menu">{menuOpen ? <X size={21}/> : <Menu size={21}/>}<span>Categorías</span></button>
        {menuOpen && <nav id="category-menu" className="category-menu" aria-label="Categorías">
          <button onClick={() => browse()}>Todos los productos<ChevronRight size={15}/></button>
          {[...categories].sort((a, b) => a.id - b.id).map(({id, nombre}) => <button key={id} onClick={() => browse(nombre)}>{nombre}<ChevronRight size={15}/></button>)}
        </nav>}
      </div>
      <form className="store-search" role="search" onSubmit={e => {e.preventDefault();setPage('catalogo');requestAnimationFrame(() => document.getElementById('productos')?.scrollIntoView({behavior:'smooth'}));}}><input aria-label="Buscar en la tienda" placeholder="Busca aquí la tecnología para ti" value={search} onChange={e => {setSearch(e.target.value);setPage('catalogo');}}/><button aria-label="Buscar" type="submit"><Search size={21}/></button></form>
      <nav className="store-actions" aria-label="Mi cuenta">
        {inPerson ? <button type="button" className="store-nav account-button" onClick={() => setPage('ventas')} aria-current={page === 'ventas' ? 'page' : undefined}><Users size={22}/><span>{firstName}<small>Mis ventas</small></span></button>
          : user ? <button className="store-nav account-button" onClick={() => setPage('pedidos')}><Users size={22}/><span>Hola, {firstName}<small>Mis pedidos</small></span></button>
          : <button className="store-nav account-button" onClick={onRequestLogin}><Users size={22}/><span>Hola, ingresa<small>Iniciar sesión / Registrarme</small></span></button>}
        {user && <button className="store-nav logout-button" onClick={onLogout} aria-label="Cerrar sesión"><LogOut size={19}/></button>}
        <button className="header-cart" onClick={viewCart} aria-label={`${inPerson ? 'Ver venta' : 'Ver carrito'}, ${count} productos`}><ShoppingCart size={24}/><span>{count}</span></button>
      </nav>
    </div></header>
    {page === 'catalogo' && <div className="store-notice"><PackageCheck size={18}/><strong>{inPerson ? 'Venta presencial en sucursal' : 'Retiro en sucursal o envío a domicilio'}</strong></div>}
    <main className="store-main">
      {showHero && <>
        <section
          className={`store-hero hero-slide-${slide}`}
          aria-label="Productos destacados"
          ref={heroRef}
        >
          <div className="hero-copy">
            <div className="hero-copy-slides">
              {heroSlides.map((item, index) => (
                <div className="hero-layer" key={item.sku} aria-hidden={index !== slide}>
                  <h1>{item.title}</h1>
                  <p>{item.copy}</p>
                  <button className="hero-cta" tabIndex={index === slide ? 0 : -1} onClick={() => browse(item.category)}>{item.action}<ArrowRight size={18}/></button>
                </div>
              ))}
            </div>
            <div className="hero-pagination" aria-label="Elegir destacado">
              {heroSlides.map((item, i) => <button key={item.sku} aria-label={`Ver destacado ${i + 1}: ${item.category}`} aria-pressed={i === slide} className={i === slide ? 'active' : ''} onClick={() => setSlide(i)}/>)}
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-orbit"/>
            <div className="hero-products">
              {heroSlides.map((item, index) => (
                <div className="hero-product hero-layer" key={item.sku} aria-hidden={index !== slide}>
                  <ProductImage sku={item.sku} name={item.name} priority sizes="(max-width: 640px) 75vw, 480px"/>
                </div>
              ))}
            </div>
            <div className="hero-caption">
              <span>Producto destacado</span>
              {heroSlides.map((item, index) => (
                <strong className="hero-layer" key={item.sku} aria-hidden={index !== slide}>{item.name}</strong>
              ))}
              <ArrowUpRight size={25}/>
            </div>
          </div>
        </section>
        <section className="featured-categories" aria-label="Explora nuestras categorías">{featuredCategories.map(({name, icon: Icon, detail}) => <button onClick={() => browse(name)} key={name}><span className="category-icon"><Icon size={25}/></span><span><b>{name}</b><small>{detail}</small></span><ArrowUpRight size={19}/></button>)}</section>
      </>}
      <div hidden={page !== 'catalogo'}><Commerce online={!inPerson} guest={!user} onRequestLogin={onRequestLogin} onSessionExpired={onSessionExpired} search={search} onSearch={setSearch} category={category} categories={categories} onCategory={setCategory} onCartCount={setCount}/></div>
      {page === 'pedidos' && orders}
      {page === 'ventas' && inPerson && <SalesHistory onBack={() => setPage('catalogo')}/>}
    </main>
    <footer className="store-footer" id="store-location"><div><img className="footer-brand" src="/images/brand/pc-factory-logo.svg" alt="PC Factory" width="912" height="253"/></div><div><b>Sucursal Antofagasta</b><p>{inPerson ? 'Venta en mostrador.' : 'Retiro en tienda y envío a domicilio.'}</p></div><small>Prototipo académico · Datos y precios ficticios · Imágenes referenciales</small></footer>
    {authDialog}
  </div>;
}
