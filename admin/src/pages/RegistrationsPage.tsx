import { useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createColumnHelper, flexRender, getCoreRowModel, useReactTable, type VisibilityState } from '@tanstack/react-table'
import { Alert, Button, Card, Dropdown, FloatingLabel, Form, Stack, Table } from 'react-bootstrap'
import { api, can, downloadCsv, WORKFLOW_LABELS, type RegistrationRow } from '../api'
import type { ShellContext } from '../layout/AdminShell'
import { Dialog, Empty, ErrorText, Loading, PageHeader, StatusBadge } from '../components'

const helper = createColumnHelper<RegistrationRow>()
const STATUSES = Object.keys(WORKFLOW_LABELS)

type BulkResult = { succeeded: { registrationId: number; registrationNumber: string; workflowStatus: string }[]; failed: { registrationId: number; message: string }[] }

export function RegistrationsPage() {
  const { user, organizationId, seasonId, eventId } = useOutletContext<ShellContext>()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<Record<number, boolean>>({})
  const [visibility, setVisibility] = useState<VisibilityState>({})
  const [action, setAction] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [category, setCategory] = useState('Main League')
  const [result, setResult] = useState<BulkResult | null>(null)
  const client = useQueryClient()
  const status = params.get('workflowStatus') || ''
  const limit = 25
  const queryString = new URLSearchParams({
    limit: String(limit),
    offset: String(page * limit),
    ...(status ? { workflowStatus: status } : {}),
    ...(q ? { q } : {}),
    ...(organizationId ? { organizationId } : {}),
    ...(seasonId ? { seasonId } : {}),
    ...(eventId ? { eventId } : {}),
  }).toString()

  const list = useQuery({
    queryKey: ['registrations', queryString],
    queryFn: () => api<RegistrationRow[]>(`/api/v1/admin/registrations?${queryString}`),
  })
  const bulk = useMutation({
    mutationFn: (body: Record<string, unknown>) => api<BulkResult>('/api/v1/admin/registrations/bulk', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: async (response) => {
      setResult(response.data)
      setSelected({})
      setAction(null)
      setReason('')
      await client.invalidateQueries({ queryKey: ['registrations'] })
      await client.invalidateQueries({ queryKey: ['admin-context'] })
      await client.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const rows = list.data?.data || []
  const total = list.data?.pagination?.total || 0
  const ids = Object.entries(selected).filter(([, on]) => on).map(([id]) => Number(id))

  const columns = useMemo(() => [
    helper.display({
      id: 'select',
      header: () => (
        <Form.Check
          aria-label="Select page"
          checked={rows.length > 0 && rows.every((row) => selected[row.registration_id])}
          onChange={(event) => {
            const next = { ...selected }
            rows.forEach((row) => { next[row.registration_id] = event.target.checked })
            setSelected(next)
          }}
        />
      ),
      cell: ({ row }) => (
        <Form.Check
          aria-label={`Select ${row.original.registration_number}`}
          checked={Boolean(selected[row.original.registration_id])}
          onChange={(event) => setSelected({ ...selected, [row.original.registration_id]: event.target.checked })}
        />
      ),
    }),
    helper.accessor('registration_number', { header: 'Number', cell: (info) => <Link to={`/registrations/${info.row.original.registration_id}`}>{info.getValue()}</Link> }),
    helper.accessor('full_name', { header: 'Player' }),
    helper.accessor('tournament_title', { header: 'Tournament' }),
    helper.accessor('workflow_status', { header: 'Status', cell: (info) => <StatusBadge status={info.getValue()} /> }),
    helper.accessor('age_at_cutoff', { header: 'Age at cutoff', cell: (info) => info.getValue() ?? '—' }),
    helper.accessor('gender', { header: 'Gender', cell: (info) => info.getValue() || '—' }),
    helper.accessor('city', { header: 'City', cell: (info) => info.getValue() || '—' }),
    helper.accessor('mobile', { header: 'Mobile', cell: (info) => info.getValue() || '—' }),
    helper.accessor('assigned_category', { header: 'Category', cell: (info) => info.getValue() || 'Unassigned' }),
    helper.accessor('payment_status', { header: 'Payment' }),
    helper.accessor('auction_eligibility', { header: 'Auction eligibility' }),
  ], [rows, selected])

  const table = useReactTable({
    data: rows,
    columns,
    state: { columnVisibility: visibility },
    onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(),
  })

  const needsReason = action === 'reject' || action === 'request_info'

  return (
    <section>
      <PageHeader eyebrow="Players" title="Registration approval">
        <Button variant="outline-primary" onClick={() => downloadCsv(`/api/v1/admin/registrations/export?${queryString}`)}>Export CSV</Button>
        <Button variant="outline-secondary" className="no-print" onClick={() => window.print()}>Print</Button>
      </PageHeader>
      <Stack direction="horizontal" gap={2} className="mb-3 flex-wrap no-print">
        <FloatingLabel controlId="reg-search" label="Search name, mobile, city, number" style={{ minWidth: 280 }}>
          <Form.Control value={q} placeholder="Search name, mobile, city, number" onChange={(event) => { setQ(event.target.value); setPage(0) }} />
        </FloatingLabel>
        <FloatingLabel controlId="reg-status" label="Status" style={{ minWidth: 220 }}>
          <Form.Select value={status} onChange={(event) => { const next = new URLSearchParams(params); if (event.target.value) next.set('workflowStatus', event.target.value); else next.delete('workflowStatus'); setParams(next); setPage(0) }}>
            <option value="">All statuses</option>
            {STATUSES.map((item) => <option key={item} value={item}>{WORKFLOW_LABELS[item]}</option>)}
          </Form.Select>
        </FloatingLabel>
        <Dropdown>
          <Dropdown.Toggle variant="outline-secondary">Columns</Dropdown.Toggle>
          <Dropdown.Menu>
            {table.getAllLeafColumns().filter((column) => column.id !== 'select').map((column) => (
              <Dropdown.Item key={column.id} as="div" onClick={(event) => event.stopPropagation()}>
                <Form.Check label={String(column.columnDef.header)} checked={column.getIsVisible()} onChange={column.getToggleVisibilityHandler()} />
              </Dropdown.Item>
            ))}
          </Dropdown.Menu>
        </Dropdown>
      </Stack>
      {can(user, 'registrations:approve') && ids.length > 0 && (
        <Alert variant="primary" className="d-flex flex-wrap gap-2 align-items-center">
          <span className="me-auto">{ids.length} selected</span>
          <Button size="sm" onClick={() => setAction('approve')}>Bulk approve</Button>
          <Button size="sm" variant="outline-danger" onClick={() => setAction('reject')}>Bulk reject</Button>
          <Button size="sm" variant="outline-secondary" onClick={() => setAction('request_info')}>Request information</Button>
          <Button size="sm" variant="outline-secondary" onClick={() => setAction('assign_category')}>Assign category</Button>
        </Alert>
      )}
      {list.isLoading && <Loading label="Loading registrations…" />}
      {list.isError && <ErrorText error={list.error} />}
      {rows.length === 0 && !list.isLoading && !list.isError && <Empty>No registrations match these filters.</Empty>}
      {rows.length > 0 && (
        <Table responsive hover>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => <th key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</th>)}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Stack direction="horizontal" className="justify-content-between no-print">
        <Button variant="outline-secondary" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</Button>
        <span className="text-secondary">{total === 0 ? 0 : page * limit + 1}–{Math.min(total, page * limit + rows.length)} of {total}</span>
        <Button variant="outline-secondary" disabled={(page + 1) * limit >= total} onClick={() => setPage((value) => value + 1)}>Next</Button>
      </Stack>
      {result && (
        <Card className="mt-3">
          <Card.Body>
            <Card.Title as="h2" className="h6">Bulk result</Card.Title>
            <p className="mb-2">{result.succeeded.length} updated.</p>
            {result.failed.length > 0 && (
              <ul className="mb-0">{result.failed.map((item) => <li key={item.registrationId}>Registration {item.registrationId}: {item.message}</li>)}</ul>
            )}
          </Card.Body>
        </Card>
      )}
      {action && (
        <Dialog title="Confirm bulk action" onClose={() => setAction(null)}>
          <Form onSubmit={(event) => {
            event.preventDefault()
            bulk.mutate({
              registrationIds: ids,
              action,
              reason,
              category: action === 'assign_category' ? category : undefined,
            })
          }}>
            <p>Each selected registration is validated on its own. Failures stay listed.</p>
            {action === 'assign_category' && (
              <FloatingLabel controlId="bulk-category" label="Category" className="mb-3">
                <Form.Select value={category} onChange={(event) => setCategory(event.target.value)}>
                  {['Main League', 'Gen Z League', 'Veterans League', "Women's League"].map((item) => <option key={item}>{item}</option>)}
                </Form.Select>
              </FloatingLabel>
            )}
            <FloatingLabel controlId="bulk-reason" label={needsReason ? 'Reason' : 'Reason (optional)'} className="mb-3">
              <Form.Control as="textarea" placeholder="Reason" style={{ height: 96 }} value={reason} onChange={(event) => setReason(event.target.value)} required={needsReason} />
            </FloatingLabel>
            {bulk.isError && <ErrorText error={bulk.error} />}
            <Button type="submit" disabled={bulk.isPending}>{bulk.isPending ? 'Working…' : 'Confirm'}</Button>
          </Form>
        </Dialog>
      )}
    </section>
  )
}
