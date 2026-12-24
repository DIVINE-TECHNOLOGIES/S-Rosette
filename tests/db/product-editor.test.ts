import { expect, it } from "vitest";
import { ADMIN_ID, USER_ID, as, createDb, seedBasics, createOrderSql } from "./harness";

it("saves product options atomically, restricts access and preserves order history on deletion", async () => {
  const db = await createDb();
  try {
    await seedBasics(db);
    const save = (slug: string, colours: string[], publish = true) =>
      db.query("select create_full_product($1,$2,$3,$4,3)", [
        JSON.stringify({ slug, name: "Daisy", price: 49900, compare_at_price: 59900, is_published: publish, video_path: "demo.mp4" }),
        JSON.stringify([{ path: "main.jpeg" }, { path: "blue.jpeg", colour: "Blue" }]),
        ["iPhone 15", "Samsung S24"], colours,
      ]);
    await as(db, "authenticated", USER_ID, async () => {
      await expect(save("blocked", [])).rejects.toThrow("admin_required");
    });
    await as(db, "authenticated", ADMIN_ID, async () => {
      await expect(save("missing", [])).rejects.toThrow("missing_upload");
      await db.exec(`insert into storage.objects(bucket_id,name) values
        ('product-images','main.jpeg'),('product-images','blue.jpeg'),('product-videos','demo.mp4')`);
      await expect(save("daisy", ["Blue","Blue"])).rejects.toThrow(/duplicate key/);
      await save("daisy", ["Blue","Pink"]);
      await save("draft", [], false);
      expect((await db.query("select colour from product_variants v join products p on p.id=v.product_id where slug='draft'")).rows)
        .toEqual([{ colour: null }, { colour: null }]);
    });
    await as(db, "anon", null, async () => {
      expect((await db.query("select slug,video_path,compare_at_price from products where slug in ('daisy','draft')")).rows)
        .toEqual([{ slug: "daisy", video_path: "demo.mp4", compare_at_price: 59900 }]);
      expect((await db.query("select storage_path from product_images i join products p on p.id=i.product_id where slug='daisy' and is_primary")).rows)
        .toEqual([{ storage_path: "main.jpeg" }]);
    });
    const variants = await db.query<{ id: string; stock_quantity: number }>("select v.id,stock_quantity from product_variants v join products p on v.product_id=p.id where slug='daisy'");
    expect(variants.rows).toHaveLength(4);
    expect(variants.rows.every(v => v.stock_quantity === 3)).toBe(true);
    const order = createOrderSql(crypto.randomUUID(), "cod", [{ variant_id: variants.rows[0].id, quantity: 1, unit_price: 49900 }]);
    await db.query(order.sql, order.params);
    await as(db, "authenticated", ADMIN_ID, () => db.query("delete from products where slug='daisy'"));
    expect((await db.query("select product_name_snapshot,product_id,variant_id from order_items")).rows)
      .toEqual([{ product_name_snapshot: "Daisy", product_id: null, variant_id: null }]);
  } finally {
    await db.close();
  }
}, 60000);
