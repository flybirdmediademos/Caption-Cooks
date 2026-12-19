import React from "react";
import { Link as RouterLink, type LinkProps } from "react-router-dom";

interface CompatLinkProps extends Omit<LinkProps, "to"> {
  href: string;
}

export default function Link({ href, children, ...rest }: CompatLinkProps) {
  return (
    <RouterLink to={href} {...rest}>
      {children}
    </RouterLink>
  );
}
