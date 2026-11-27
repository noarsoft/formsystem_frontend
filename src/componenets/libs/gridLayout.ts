import type { CSSProperties } from 'react'

export interface GridPosition {
  colno?: number
  rowno?: number
  colspan?: number
  rowspan?: number
}

function checkAxis(name: string, start: number | undefined, span: number, size: number | undefined) {
  if (start !== undefined && (!Number.isInteger(start) || start < 0)) {
    throw new Error(`Grid ${name}no must be an integer >= 0`)
  }
  if (!Number.isInteger(span) || span < 1) {
    throw new Error(`Grid ${name}span must be an integer >= 1`)
  }
  if (size !== undefined && (start ?? 0) + span > size) {
    throw new Error(`Grid cell at ${name}no ${start ?? 0} (span ${span}) exceeds ${size} ${name}s`)
  }
}

function line(start: number | undefined, span: number): string | undefined {
  if (start === undefined) return span > 1 ? `span ${span}` : undefined
  return `${start + 1} / span ${span}`
}

export interface Cell {
  colno: number
  rowno: number
}

// Cells of a `columns` x `rows` grid not covered by any positioned child (spans included).
export function freeGridCells(positions: GridPosition[], columns: number, rows: number): Cell[] {
  const used = new Set<string>()
  for (const child of positions) {
    if (child.colno === undefined || child.rowno === undefined) continue
    for (let c = child.colno; c < child.colno + (child.colspan ?? 1); c++) {
      for (let r = child.rowno; r < child.rowno + (child.rowspan ?? 1); r++) used.add(`${c},${r}`)
    }
  }
  const cells: Cell[] = []
  for (let rowno = 0; rowno < rows; rowno++) {
    for (let colno = 0; colno < columns; colno++) {
      if (!used.has(`${colno},${rowno}`)) cells.push({ colno, rowno })
    }
  }
  return cells
}

// The first problem `gridCellStyles` finds (bad size, cell outside the grid, overlapping cells),
// or null when the layout is valid.
export function gridProblem(positions: GridPosition[], columns: number, rows?: number): string | null {
  try {
    gridCellStyles(positions, columns, rows)
    return null
  } catch (error) {
    return (error as Error).message
  }
}

// Validates every cell and returns its CSS placement; cells without
// colno/rowno are auto-placed by the browser.
export function gridCellStyles(
  positions: GridPosition[],
  columns: number,
  rows?: number,
): CSSProperties[] {
  if (!Number.isInteger(columns) || columns < 1) {
    throw new Error('Grid columns must be an integer >= 1')
  }
  if (rows !== undefined && (!Number.isInteger(rows) || rows < 1)) {
    throw new Error('Grid rows must be an integer >= 1')
  }

  const occupied = new Set<string>()
  return positions.map((position) => {
    const colspan = position.colspan ?? 1
    const rowspan = position.rowspan ?? 1
    checkAxis('col', position.colno, colspan, columns)
    checkAxis('row', position.rowno, rowspan, rows)

    if (position.colno !== undefined && position.rowno !== undefined) {
      for (let col = position.colno; col < position.colno + colspan; col++) {
        for (let row = position.rowno; row < position.rowno + rowspan; row++) {
          const cell = `${col},${row}`
          if (occupied.has(cell)) {
            throw new Error(`Grid cell (colno ${col}, rowno ${row}) is used by more than one control`)
          }
          occupied.add(cell)
        }
      }
    }

    return {
      gridColumn: line(position.colno, colspan),
      gridRow: line(position.rowno, rowspan),
    }
  })
}
