import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductDetail from "@/components/ProductDetail";
import { findProduct, PRODUCTS } from "@/lib/products";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/produk/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: findProduct(id)?.fullName ?? "Product" };
}

export default async function ProductPage({ params }: PageProps<"/produk/[id]">) {
  const { id } = await params;
  if (!findProduct(id)) notFound();
  return <ProductDetail id={id} />;
}
