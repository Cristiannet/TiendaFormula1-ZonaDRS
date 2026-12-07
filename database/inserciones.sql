 Simulación: script de inserción de datos

INSERT INTO categorias (nombre) VALUES
('Camisetas'), ('Shorts'), ('Chaquetas'), ('Accesorios');

INSERT INTO equipos (nombre) VALUES
('Junior de Barranquilla'), ('Atlético Nacional'), ('Millonarios'), ('Selección Colombia');

INSERT INTO tallas (nombre, orden) VALUES
('S', 1), ('M', 2), ('L', 3), ('XL', 4);

INSERT INTO usuarios (roles, nombre, equipo_favorito, correo, telefono, contrasena, direccion) VALUES
('ADMIN',   'Administrador Zona DRS', NULL, 'admin@zonadrs.com',  '3001112233', '$2a$10$hashadmin',  'Calle 72 #45-10, Barranquilla'),
('CLIENTE', 'Carlos Pérez',           1,    'carlos@correo.com',  '3014445566', '$2a$10$hashcarlos', 'Carrera 50 #80-25, Barranquilla'),
('CLIENTE', 'María Gómez',            2,    'maria@correo.com',   '3027778899', '$2a$10$hashmaria',  'Calle 10 #43-20, Medellín'),
('CLIENTE', 'Andrés Rodríguez',       3,    'andres@correo.com',  '3150001122', '$2a$10$hashandres', 'Avenida 68 #24-30, Bogotá');

INSERT INTO productos (categoria_id, equipo_id, nombre, descripcion, precio, etiqueta, imagen) VALUES
(1, 1,    'Camiseta local Junior 2026',    'Camiseta oficial rojiblanca temporada 2026', 189900.00, 'Nuevo',  'img/junior-local.jpg'),
(1, 2,    'Camiseta local Nacional 2026',  'Camiseta oficial verdolaga temporada 2026',  189900.00, 'Nuevo',  'img/nacional-local.jpg'),
(1, 4,    'Camiseta Selección Colombia',   'Camiseta amarilla de la Selección',          249900.00, 'Top',    'img/colombia-local.jpg'),
(2, 3,    'Short de entrenamiento Millos', 'Short azul en tela liviana',                  79900.00, NULL,     'img/millos-short.jpg'),
(3, 1,    'Chaqueta rompevientos Junior',  'Chaqueta para salir antes del partido',      159900.00, 'Oferta', 'img/junior-chaqueta.jpg'),
(4, NULL, 'Bufanda tejida Zona DRS',       'Bufanda de la tienda, sin equipo',            39900.00, NULL,     'img/bufanda.jpg');

INSERT INTO producto_tallas (producto_id, talla_id, stock) VALUES
(1, 1, 10), (1, 2, 15), (1, 3, 12), (1, 4, 5),
(2, 2, 8),  (2, 3, 10),
(3, 1, 6),  (3, 2, 20), (3, 3, 18), (3, 4, 9),
(4, 2, 7),  (4, 3, 7),
(5, 3, 4),  (5, 4, 3),
(6, 2, 30);

INSERT INTO pedidos (usuario_id, estado, ciudad, total) VALUES
(2, 'entregado', 'Barranquilla', 599700.00),
(3, 'pendiente', 'Medellín',     269700.00),
(4, 'enviado',   'Bogotá',       329800.00);

-- subtotal no se inserta: PostgreSQL lo calcula solo (cantidad * precio_unitario)
INSERT INTO detalle_pedido (pedido_id, producto_id, talla_id, cantidad, precio_unitario) VALUES
(1, 1, 2, 1, 189900.00),
(1, 5, 3, 1, 159900.00),
(1, 3, 2, 1, 249900.00),
(2, 2, 3, 1, 189900.00),
(2, 6, 2, 2,  39900.00),
(3, 3, 3, 1, 249900.00),
(3, 4, 2, 1,  79900.00);

Con estas dos consultas puedes mostrar que los datos quedaron bien relacionados:

-- Productos con su categoría y equipo
SELECT p.nombre AS producto, c.nombre AS categoria, e.nombre AS equipo, p.precio
FROM productos p
JOIN categorias c ON c.id = p.categoria_id
LEFT JOIN equipos e ON e.id = p.equipo_id
ORDER BY p.id;

-- Detalle de cada pedido con cliente, producto y talla
SELECT pe.id AS pedido, u.nombre AS cliente, pr.nombre AS producto,
       t.nombre AS talla, d.cantidad, d.subtotal
FROM detalle_pedido d
JOIN pedidos pe   ON pe.id = d.pedido_id
JOIN usuarios u   ON u.id = pe.usuario_id
JOIN productos pr ON pr.id = d.producto_id
JOIN tallas t     ON t.id = d.talla_id
ORDER BY pe.id;
