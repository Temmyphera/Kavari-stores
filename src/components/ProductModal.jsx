import React, { useState, useEffect } from "react";
import { createProduct, updateProduct } from "../lib/supabaseHelpers";

export default function ProductModal({ show, onClose, product, onSaved }) {
  const [form, setForm] = useState({
    id: "",
    name: "",
    quantity: "",
    bulkCost: "",
    salePerUnit: "",
    description: "",
    coverFile: "",
    coverPreview: "",
    galleryFiles: "",
    categoryId: "",
    colors: "",
  });
  const [saving, setSaving] = useState(false);
  const [saveSlow, setSaveSlow] = useState(false);

  // show a small hint if saving takes longer than expected
  useEffect(() => {
    let t;
    if (saving) {
      t = setTimeout(() => { setSaveSlow(true); console.warn('Save taking longer than expected'); }, 8000);
    } else {
      setSaveSlow(false);
    }
    return () => clearTimeout(t);
  }, [saving]);

  useEffect(() => {
    if (product) {
      setForm({
        id: product.id || "",
        name: product.name || "",
        quantity: product.quantity || "",
        bulkCost: product.bulk_cost || "",
        salePerUnit: product.sale_per_unit || "",
        description: product.description || "",
        coverFile: product.cover_file || "",
        coverPreview: product.coverPreview || "",
        galleryFiles: product.gallery_files || "",
        categoryId: product.category_id || "",
        colors: product.colors ? product.colors.join(", ") : "",
      });
    }
  }, [product]);

  // debug: ensure we see form changes
  useEffect(() => {
    console.debug("ProductModal product:", product, "form:", form);
  }, [product, form]);

  const handleSave = async (e) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    if (saving) return;
    setSaving(true);
    console.debug("Saving product", form);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        quantity: Number(form.quantity || 0),
        bulk_cost: Number(form.bulkCost || 0),
        sale_per_unit: Number(form.salePerUnit || 0),
        category_id: form.categoryId || null,
        colors: form.colors ? form.colors.split(",").map(s => s.trim()).filter(Boolean) : [],
        cover_file: form.coverFile || form.coverPreview || form.cover_file,
        gallery_files: form.galleryFiles || []
      };

      let res;
      if (form.id) {
        res = await updateProduct(form.id, payload);
      } else {
        res = await createProduct(payload);
      }
      console.debug("Save result", res);
      if (onSaved) onSaved(res);
      onClose();
    } catch (err) {
      console.error("Failed to save product:", err);
      alert("Failed to save product: " + (err?.message || String(err)));
    } finally {
      setSaving(false);
    }
  };

  // ensure the form uses handleSave as onSubmit

  return (
    <form onSubmit={handleSave}>
      <div className="modal-overlay">
        <div className="modal">
          <h3>{product ? "Edit Product" : "Add New Product"}</h3>

          <input
            placeholder="Product Name"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
          />

          <input
            placeholder="Quantity"
            type="number"
            value={form.quantity}
            onChange={e => setForm({ ...form, quantity: e.target.value })}
          />

          <input
            placeholder="Cost Price (Optional)"
            type="number"
            value={form.bulkCost}
            onChange={e => setForm({ ...form, bulkCost: e.target.value })}
          />

          <input
            placeholder="Selling Price"
            type="number"
            value={form.salePerUnit}
            onChange={e => setForm({ ...form, salePerUnit: e.target.value })}
          />

          <textarea
            placeholder="Product Description (optional)"
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            style={{ width: "100%", minHeight: "80px", padding: "10px", borderRadius: "10px", border: "1px solid #ccc", marginBottom: "12px" }}
          />

          <input
            placeholder="Image URL or Base64"
            value={form.coverFile}
            onChange={e => setForm({ ...form, coverFile: e.target.value })}
          />

          <div className="modal-actions">
            <button className="cancel" onClick={onClose}>Cancel</button>
            <button className="save" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </button>
          </div>          {saveSlow ? <div style={{ marginTop: 8, color: '#f39c12' }}>Still saving — if this persists, check your network or the console for errors.</div> : null}        </div>
      </div>
    </form>
  );
}
