-- SPEC 07: la ficha "caida" pasa a llamarse CASCADA. El id, los textos y la portada no cambian.

update public.games set title = 'CASCADA' where id = 'caida';
