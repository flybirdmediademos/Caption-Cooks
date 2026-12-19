import React from "react";

export function notFound(): never {
  throw new Error("Page not found");
}
