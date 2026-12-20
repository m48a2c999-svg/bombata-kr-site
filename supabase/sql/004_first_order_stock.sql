-- 2026-12-20 1차 입고 수량으로 재고 맞추기 (주문 43801 / 프로포마 1898 / 상업송장 495, 22개 컬러 210개)
-- 보통은 관리자 페이지(admin.html)의 「1차 입고 수량(210개)으로 맞추기」 버튼을 쓰면 됩니다.
-- 이 파일은 같은 내용을 Supabase SQL 편집기에서 직접 넣을 때를 위한 기록입니다. bombata_ 표만 건드립니다.
insert into public.bombata_stock (product_id, color_key, qty, note) values
  ('g100','antracite',8,'1차 입고'), ('g100','khaki',10,'1차 입고'), ('g100','blu',7,'1차 입고'),
  ('velluto','nero',10,'1차 입고'), ('velluto','blu',10,'1차 입고'), ('velluto','petrol',10,'1차 입고'), ('velluto','terracotta',10,'1차 입고'),
  ('teddy','antracite',10,'1차 입고'), ('teddy','tortora',10,'1차 입고'), ('teddy','rosso',10,'1차 입고'),
  ('tweed','nero',6,'1차 입고'), ('tweed','ocra',10,'1차 입고'), ('tweed','verde',10,'1차 입고'), ('tweed','blu',10,'1차 입고'),
  ('eco-camoscio','blu',10,'1차 입고'), ('eco-camoscio','tortora',10,'1차 입고'), ('eco-camoscio','khaki',10,'1차 입고'),
  ('nylon-20','nero',10,'1차 입고'), ('nylon-20','blu',10,'1차 입고'), ('nylon-20','verde',10,'1차 입고'), ('nylon-20','rosso',10,'1차 입고'),
  ('taormina','giallo',9,'1차 입고')
on conflict (product_id, color_key) do update set qty = excluded.qty, note = excluded.note, updated_at = now();
