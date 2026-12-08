-- Catálogo ficticio de la demo local. Las imágenes por SKU están en frontend/public/images/products.
BEGIN;
SELECT pg_advisory_xact_lock(970010);

CREATE TEMP TABLE demo_catalogo_nuevo (
  sku text PRIMARY KEY,nombre text NOT NULL,categoria text NOT NULL,proveedor text NOT NULL,
  precio integer NOT NULL,costo integer NOT NULL,stock integer NOT NULL,minimo integer NOT NULL
) ON COMMIT DROP;

INSERT INTO demo_catalogo_nuevo VALUES
  ('PFA152','Notebook Lenovo ThinkPad T14 Gen 6 14″, 16 GB, SSD 512 GB','Notebooks','Lenovo Chile',2195990,1603100,12,3),
  ('PFA153','Notebook ASUS Vivobook 14 X1404MA, Core 5, 8 GB, SSD 512 GB','Notebooks','ASUS Chile',700990,511700,18,3),
  ('PFA154','Notebook gamer ASUS V16 16″, RTX 4050, SSD 512 GB','Notebooks','ASUS Chile',927990,677400,7,3),
  ('PFA155','Notebook HP OmniBook 3 14-hu0050la, 8 GB, SSD 512 GB','Notebooks','HP Chile',618990,451900,25,3),
  ('PFA156','Notebook Acer Aspire Lite 15, Ryzen 5, 8 GB, SSD 512 GB','Notebooks','Acer Chile',597990,436500,5,3),
  ('PFA157','Notebook Dell Pro 14, Core Ultra 5, 16 GB, SSD 512 GB','Notebooks','Dell',1680990,1227100,16,3),
  ('PFA158','PC Gamer Esgaming Core i7-14700, RTX 5060 Ti, SSD 1 TB','Computadores','ESGaming',2577990,1881900,24,3),
  ('PFA159','PC Gamer Gear Ryzen 5 7600, RTX 5050, SSD 1 TB','Computadores','Gear',1340990,978900,3,3),
  ('PFA160','All-in-One ASUS V440VA 23,8″, 16 GB, SSD 512 GB','Computadores','ASUS Chile',1049990,766500,10,3),
  ('PFA161','All-in-One HP Pro Studio 4 G1 23,8″, 24 GB, SSD 512 GB','Computadores','HP Chile',2061990,1505300,26,3),
  ('PFA162','Mini PC HP ProDesk 4 AI G1i, Core Ultra 7, SSD 512 GB','Computadores','HP Chile',1731990,1264400,14,3),
  ('PFA163','Apple Mac mini, 16 GB, SSD 256 GB, plata','Computadores','Apple',1113990,813200,0,3),
  ('PFA164','Tarjeta gráfica Gigabyte Radeon RX 9070 GRE 12 GB Gaming OC','Componentes','Gigabyte',752990,549700,25,3),
  ('PFA165','Tarjeta gráfica ASUS Dual GeForce RTX 5060 8 GB OC','Componentes','ASUS Chile',649990,474500,5,3),
  ('PFA166','Procesador AMD Ryzen 5 8600G AM5','Componentes','AMD',226990,165700,16,5),
  ('PFA167','Procesador Intel Core i5-12400 LGA1700','Componentes','Intel',247990,181000,24,5),
  ('PFA168','Placa madre ASUS Prime A520M-K AM4','Componentes','ASUS Chile',66990,48900,3,8),
  ('PFA169','Fuente de poder ASUS AP-750G 750 W 80 Plus Gold','Componentes','ASUS Chile',103990,75900,10,5),
  ('PFA170','Memoria ADATA XPG DDR5 UDIMM 16 GB','Componentes','ADATA',360990,263500,26,3),
  ('PFA171','Disipador Cooler Master Hyper 212 3DHP Black ARGB','Componentes','Cooler Master',44990,32800,14,8),
  ('PFA172','Control inalámbrico Xbox Velocity Green','Gaming','Microsoft',85990,62800,0,5),
  ('PFA173','Mousepad Argom Combat XXL negro','Gaming','Argom',13990,10200,12,8),
  ('PFA174','Audífonos inalámbricos HyperX Cloud Alpha','Gaming','HyperX',103990,75900,18,5),
  ('PFA175','Micrófono HyperX QuadCast 2 negro','Gaming','HyperX',126990,92700,7,5),
  ('PFA176','Silla Cougar Fusion One Gold F','Gaming','Cougar',189990,138700,24,5),
  ('PFA177','Volante Logitech G29 Driving Force para PlayStation y PC','Gaming','Logitech',288990,211000,3,5),
  ('PFA178','Mouse inalámbrico Logitech Signature M650 blanco','Periféricos','Logitech',36990,27000,10,8),
  ('PFA179','Mouse vertical Logitech Lift para zurdos, negro','Periféricos','Logitech',84990,62000,26,5),
  ('PFA180','Teclado Logitech Pebble Keys 2 K380s blanco','Periféricos','Logitech',39990,29200,14,8),
  ('PFA181','Webcam Gear 2K con enfoque automático','Periféricos','Gear',13990,10200,0,8),
  ('PFA182','Parlante portátil LG xboom Grab negro','Periféricos','LG',123990,90500,12,5),
  ('PFA183','Hub Spektra USB-C con HDMI, DisplayPort y USB 3.0','Periféricos','Spektra',19990,14600,18,8),
  ('PFA184','Monitor Samsung Essential S3 22″ Full HD IPS 100 Hz','Monitores','Samsung',77990,56900,7,5),
  ('PFA185','Monitor curvo Samsung 24″ Full HD VA 100 Hz','Monitores','Samsung',113990,83200,25,5),
  ('PFA186','Monitor LG 27″ Full HD IPS 144 Hz','Monitores','LG',113990,83200,5,5),
  ('PFA187','Monitor ASUS TUF VG27AQL5A 27″ QHD 210 Hz','Monitores','ASUS Chile',206990,151100,16,5),
  ('PFA188','Monitor ViewSonic VA220A-H 22″ Full HD 120 Hz','Monitores','ViewSonic',80990,59100,26,5),
  ('PFA189','Monitor ASUS ProArt PA279CV 27″ 4K IPS','Monitores','ASUS Chile',396990,289800,14,3),
  ('PFA190','Router TP-Link TL-WR820N Wi-Fi 4 N300','Redes','TP-Link',19990,14600,0,8),
  ('PFA191','Switch TP-Link TL-SG1008P Gigabit de 8 puertos PoE+','Redes','TP-Link',63990,46700,12,8),
  ('PFA192','Adaptador USB TP-Link Archer T2U Nano AC600','Redes','TP-Link',13990,10200,18,8),
  ('PFA193','Sistema Wi-Fi Mesh TP-Link Deco M4, 2 unidades','Redes','TP-Link',113990,83200,7,5),
  ('PFA194','Repetidor Tenda A18 Wi-Fi 5 AC1200','Redes','Tenda',23990,17500,25,8),
  ('PFA195','Punto de acceso Ubiquiti U6+ Wi-Fi 6','Redes','Ubiquiti',175990,128500,5,5),
  ('PFA196','SSD Kingston NV3 1 TB M.2 NVMe PCIe 4.0','Almacenamiento','Kingston',175990,128500,16,5),
  ('PFA197','SSD Macrovip 256 GB SATA III 2,5″','Almacenamiento','Macrovip',41990,30700,24,8),
  ('PFA198','Disco externo Toshiba Canvio Basics 2 TB','Almacenamiento','Toshiba',157990,115300,3,5),
  ('PFA199','Pendrive Kingston DataTraveler Exodia S 64 GB','Almacenamiento','Kingston',9990,7300,10,8),
  ('PFA200','Tarjeta Lexar microSDXC 256 GB 633x V30','Almacenamiento','Lexar',82990,60600,12,5),
  ('PFA201','Disco duro WD Red Plus NAS 2 TB SATA 3,5″','Almacenamiento','WD',237990,173700,18,5),
  ('PFA202','Impresora Epson EcoTank L1350 Wi-Fi Direct','Impresoras','Epson',190990,139400,7,5),
  ('PFA203','Impresora térmica Epson TM-T20IVL USB y serial','Impresoras','Epson',175990,128500,25,5),
  ('PFA204','Impresora HP Smart Tank 210 Wi-Fi','Impresoras','HP Chile',144990,105800,5,5),
  ('PFA205','Impresora de etiquetas Zebra ZD22042','Impresoras','Zebra',319990,233600,16,3),
  ('PFA206','Impresora de etiquetas Brother QL-800','Impresoras','Brother',133990,97800,24,5),
  ('PFA207','McAfee Total Protection para 5 dispositivos','Software','McAfee',43990,32100,3,8),
  ('PFA208','Microsoft 365 Personal, suscripción de 12 meses','Software','Microsoft',72990,53300,10,8),
  ('PFA209','Microsoft 365 Family, suscripción de 12 meses','Software','Microsoft',87990,64200,26,5),
  ('PFA210','Microsoft Office Home 2024, licencia digital','Software','Microsoft',151990,111000,14,5),
  ('PFA211','Kaspersky Standard para 1 dispositivo, 1 año','Software','Kaspersky',20990,15300,0,8),
  ('PFA212','UPS Forza NT 2400 VA / 1200 W interactiva','Energía','Forza',209990,153300,7,3),
  ('PFA213','Brazo para monitor Polarland blanco con resorte de gas','Monitores','Polarland',34990,25500,17,5),
  ('PFA214','Lector de códigos 2D 3nStar SC415BT Bluetooth','Oficina','3nStar',87990,64200,12,4),
  ('PFA215','Tableta gráfica Wacom One Pen Tablet Small','Periféricos','Wacom',54990,40100,13,4),
  ('PFA216','Pasta térmica Thermal Grizzly Duronaut 2 g','Componentes','Thermal Grizzly',12990,9500,28,8),
  ('PFA217','Carcasa Argom USB-C para SSD M.2 NVMe','Almacenamiento','Argom',35990,26300,15,5),
  ('PFA218','Cámara IP Daewoo exterior 2K 360° con panel solar','Seguridad','Daewoo',89990,65700,8,3),
  ('PFA219','Escáner de documentos Canon imageFORMULA DR-C225 II','Oficina','Canon',329990,240900,6,2),
  ('PFA220','Batería externa Anker 10.000 mAh 22,5 W con cable USB-C','Energía','Anker',27990,20400,21,6),
  ('PFA221','Trituradora de papel Rexel Momentum S202 de 9 L','Oficina','Rexel',49990,36500,9,3),
  ('PFA222','Mochila Kensington Simply Portable 16″ impermeable, gris','Periféricos','Kensington',34990,25500,14,5),
  ('PFA223','Cable de red Linkmade Cat6 RJ45 2 m, gris','Redes','Linkmade',3990,2900,40,10),
  ('PFA224','Adaptador nano USB TP-Link Bluetooth 5.4','Periféricos','TP-Link',8990,6600,25,7),
  ('PFA225','Lector de tarjetas Argom 88R 55 en 1 USB 2.0','Almacenamiento','Argom',7990,5800,19,5),
  ('PFA226','Soporte plegable Kensington K50406 para notebook de hasta 16″','Periféricos','Kensington',22990,16800,16,5),
  ('PFA227','Cargador de pared Gyrux GaN 30 W USB-A y USB-C, blanco','Energía','Gyrux',13990,10200,22,6),
  ('PFA228','Proyector Wanbo Mozart 1 Pro LED de 900 lúmenes ANSI','Proyectores','Wanbo',399990,292000,5,2),
  ('PFA229','Ventilador Deepcool RF120 de 120 mm con luz azul','Componentes','Deepcool',9990,7300,24,7),
  ('PFA230','Capturadora de video AverMedia Live Gamer Portable','Gaming','AVerMedia',109990,80300,8,3),
  ('PFA231','Placa Raspberry Pi 4 Modelo B con 8 GB RAM','Computadores','Raspberry Pi',99990,73000,10,3);

INSERT INTO categoria(nombre)
SELECT DISTINCT d.categoria FROM demo_catalogo_nuevo d
WHERE NOT EXISTS (SELECT 1 FROM categoria c WHERE c.nombre=d.categoria)
ORDER BY d.categoria
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO proveedor(nombre,contacto)
SELECT DISTINCT d.proveedor,'demo@proveedor.test' FROM demo_catalogo_nuevo d
WHERE NOT EXISTS (SELECT 1 FROM proveedor p WHERE p.nombre=d.proveedor)
ORDER BY d.proveedor
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO producto(sku,nombre,categoria_id,proveedor_id,precio,costo)
SELECT d.sku,d.nombre,c.id,p.id,d.precio,d.costo
FROM demo_catalogo_nuevo d JOIN categoria c ON c.nombre=d.categoria JOIN proveedor p ON p.nombre=d.proveedor
WHERE NOT EXISTS (SELECT 1 FROM producto actual WHERE actual.sku=d.sku)
ORDER BY d.sku
ON CONFLICT (sku) DO NOTHING;

INSERT INTO inventario(producto_id,stock_fisico,stock_reservado,stock_minimo)
SELECT p.id,d.stock,0,d.minimo FROM demo_catalogo_nuevo d JOIN producto p ON p.sku=d.sku
ON CONFLICT (producto_id) DO NOTHING;

COMMIT;
