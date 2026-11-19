import type {
  PortalCatalogProduct,
  PortalMachineCell,
} from "../../types/portal";
import { requestStrapiRestAsService } from "./strapiClient";

export const getMachineCells = async (
  machineId: string | number,
): Promise<PortalMachineCell[]> => {
  const params = new URLSearchParams();
  params.set("filters[machine][id][$eq]", String(machineId));
  params.set("populate[product][populate][taste][fields][0]", "name");
  params.set(
    "populate[product][populate][taste][populate][main][fields][0]",
    "name",
  );
  params.set(
    "populate[product][populate][taste][populate][main][fields][1]",
    "url",
  );
  params.set(
    "populate[product][populate][taste][populate][main][fields][2]",
    "formats",
  );
  params.set(
    "populate[product][populate][custom_main][fields][0]",
    "name",
  );
  params.set(
    "populate[product][populate][custom_main][fields][1]",
    "url",
  );
  params.set(
    "populate[product][populate][custom_main][fields][2]",
    "formats",
  );
  params.set(
    "populate[product][populate][taste][populate][default_circle][fields][0]",
    "color",
  );
  params.set(
    "populate[product][populate][custom_circle][fields][0]",
    "color",
  );
  params.set(
    "populate[product][populate][product_line][populate][cups][populate][image][fields][0]",
    "url",
  );
  params.set(
    "populate[product][populate][product_line][populate][cups][populate][image][fields][1]",
    "formats",
  );
  params.set(
    "populate[product][populate][cup][populate][image][fields][0]",
    "url",
  );
  params.set(
    "populate[product][populate][cup][populate][image][fields][1]",
    "formats",
  );
  params.set("populate[product][populate][dosage]", "*");
  params.set("populate[product][fields][0]", "name");
  params.set("populate[product][fields][1]", "isActive");
  params.set("populate[product][fields][2]", "product_type");
  params.set("populate[product][fields][3]", "is_dependent");
  params.set(
    "populate[product][populate][can_be_added_to][fields][0]",
    "name",
  );
  params.set("sort[0]", "position:asc");
  params.set("pagination[pageSize]", "2000");

  return requestStrapiRestAsService<PortalMachineCell[]>(
    `/api/machine-cells?${params.toString()}`,
  );
};

export const getMachineCatalogProducts = async (
  _machineId: string | number,
  clientId: string | number,
): Promise<PortalCatalogProduct[]> => {
  // A transferred machine can still hold shared templates or the previous
  // owner's products. They remain valid assignments on this client's machines;
  // reading them here does not grant permission to edit their source records.
  const assignedIds = new Set<string>();
  for (let page = 1; ; page++) {
    const query = new URLSearchParams({
      "filters[machine][client][id][$eq]": String(clientId),
      "populate[product][fields][0]": "id",
      "fields[0]": "position",
      "sort[0]": "id:asc",
      "pagination[pageSize]": "100",
      "pagination[page]": String(page),
    });
    const cells = await requestStrapiRestAsService<PortalMachineCell[]>(`/api/machine-cells?${query}`);
    cells.forEach((cell) => { if (cell.product) assignedIds.add(String(cell.product.id)); });
    if (cells.length < 100) break;
  }
  const params = new URLSearchParams();
  params.set("filters[$or][0][author][client][id][$eq]", String(clientId));
  params.set("filters[$or][1][product_line][client][id][$eq]", String(clientId));
  Array.from(assignedIds).forEach((id, index) => params.set(`filters[$or][2][id][$in][${index}]`, id));
  params.set("fields[0]", "name");
  params.set("fields[1]", "product_type");
  params.set("fields[2]", "isActive");
  params.set("fields[3]", "is_dependent");
  params.set("populate[product_line][fields][0]", "name");
  params.set(
    "populate[product_line][populate][cups][populate][image][fields][0]",
    "url",
  );
  params.set("populate[cup][populate][image][fields][0]", "url");
  params.set("populate[brand][fields][0]", "name");
  params.set("populate[brand][populate][logo][fields][0]", "name");
  params.set("populate[brand][populate][logo][fields][1]", "url");
  params.set("populate[custom_main][fields][0]", "name");
  params.set("populate[custom_main][fields][1]", "url");
  params.set("populate[taste][fields][0]", "name");
  params.set("populate[taste][populate][main][fields][0]", "name");
  params.set("populate[taste][populate][main][fields][1]", "url");
  params.set(
    "populate[taste][populate][default_circle][fields][0]",
    "color",
  );
  params.set("populate[custom_circle][fields][0]", "color");
  params.set("populate[dosage]", "*");
  params.set("populate[can_be_added_to][fields][0]", "name");
  params.set("sort[0]", "name:asc");
  params.set("pagination[pageSize]", "100");
  const products: PortalCatalogProduct[] = [];
  for (let page = 1; ; page++) {
    params.set("pagination[page]", String(page));
    const batch = await requestStrapiRestAsService<PortalCatalogProduct[]>(`/api/products?${params}`);
    products.push(...batch);
    if (batch.length < 100) break;
  }

  return Array.from(
    new Map(products.map((product) => [String(product.id), product])).values(),
  );
};

export const updateMachineCell = async (
  cellId: string | number,
  position: number,
  productId: number | null,
  isActive: boolean,
  price: number | null,
  amountKg: number,
  maxAmountKg?: number | null,
) =>
  requestStrapiRestAsService(`/api/machine-cells/${cellId}`, {
    method: "PUT",
    body: JSON.stringify({
      data: {
        position,
        product: productId,
        isActive,
        price,
        amount_kg: amountKg,
        ...(maxAmountKg !== undefined ? { max_amount_kg: maxAmountKg } : {}),
      },
    }),
  });

export const createMachineCell = async (data: {
  machineId: string | number;
  position: number;
  productId: number | null;
  isActive: boolean;
  price: number | null;
  amountKg: number;
  maxAmountKg?: number | null;
}) =>
  requestStrapiRestAsService("/api/machine-cells", {
    method: "POST",
    body: JSON.stringify({
      data: {
        machine: data.machineId,
        position: data.position,
        product: data.productId,
        isActive: data.isActive,
        price: data.price,
        amount_kg: data.amountKg,
        ...(data.maxAmountKg !== undefined ? { max_amount_kg: data.maxAmountKg } : {}),
      },
    }),
  });

export const deleteMachineCell = async (cellId: string | number) =>
  requestStrapiRestAsService(`/api/machine-cells/${cellId}`, {
    method: "DELETE",
  });
