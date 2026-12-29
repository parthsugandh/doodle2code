import { createContext } from 'react'

/** Set while your website is written to files: where each of your pictures will be. */
export const ForFiles = createContext<((picture: string) => string) | null>(null)
