-- SPEC 10: SERPENTINA come frutas en vez de núcleos magenta. El resto de la ficha no cambia.

update public.games
set long_description = 'Una serpiente de luz recorre la grilla buscando frutas de neón. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.'
where id = 'serpentina';
