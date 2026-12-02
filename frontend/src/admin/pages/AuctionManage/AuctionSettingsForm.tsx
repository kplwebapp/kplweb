import { Button, Col, FloatingLabel, Form, Row, Table } from 'react-bootstrap'
import type { TournamentOption } from '@/services/api/auctionApi'
import { isIconCategoryName, newCategory, type CategoryDraft, type SettingKey, type SettingsDraft } from './auctionSettings'

type FieldsProps = {
  draft: SettingsDraft
  onChange: (key: SettingKey, value: string) => void
  tournaments: TournamentOption[]
  currentAuctionId?: number
  isLocked?: (key: SettingKey) => boolean
}

export function SettingsFields({ draft, onChange, tournaments, currentAuctionId, isLocked = () => false }: FieldsProps) {
  const field = (key: SettingKey) => ({
    value: draft[key],
    disabled: isLocked(key),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(key, e.target.value),
  })
  const available = tournaments.filter((t) => !t.auction_id || t.auction_id === currentAuctionId)

  return (
    <Row className="g-3">
      <Col md={6}>
        <FloatingLabel controlId="auction-title" label="Auction title">
          <Form.Control maxLength={200} required placeholder="Auction title" {...field('title')} />
        </FloatingLabel>
      </Col>
      <Col md={6}>
        <FloatingLabel controlId="auction-tournament" label="Cricket tournament">
          <Form.Select {...field('event_id')} disabled={isLocked('event_id')}>
            <option value="">Not linked yet</option>
            {available.map((t) => (
              <option key={t.event_id} value={t.event_id}>
                {t.title}{t.is_archived ? ' (archived)' : ''}
              </option>
            ))}
          </Form.Select>
        </FloatingLabel>
        <Form.Text>
          Only cricket tournaments marked “Requires auction” appear here. Registered players form the pool; tournament
          teams join automatically.
        </Form.Text>
      </Col>

      <Col md={3}>
        <FloatingLabel controlId="auction-date" label="Date and time">
          <Form.Control type="datetime-local" placeholder="Date and time" {...field('auction_date')} />
        </FloatingLabel>
      </Col>
      <Col md={3}>
        <FloatingLabel controlId="auction-venue" label="Venue">
          <Form.Control maxLength={200} placeholder="Venue" {...field('venue')} />
        </FloatingLabel>
      </Col>
      <Col md={3}>
        <FloatingLabel controlId="auction-budget" label="Points per team">
          <Form.Control type="number" min={0} step={1} placeholder="Points per team" {...field('budget_per_team')} />
        </FloatingLabel>
      </Col>
      <Col md={3}>
        <FloatingLabel controlId="auction-increment" label="Bid increment">
          <Form.Control type="number" min={1} step={1} placeholder="Bid increment" {...field('min_bid_increment')} />
        </FloatingLabel>
      </Col>

      <Col md={3}>
        <FloatingLabel controlId="auction-min-squad" label="Min squad">
          <Form.Control type="number" min={0} step={1} placeholder="Min squad" {...field('min_players_per_team')} />
        </FloatingLabel>
      </Col>
      <Col md={3}>
        <FloatingLabel controlId="auction-max-squad" label="Max squad">
          <Form.Control type="number" min={1} step={1} placeholder="Max squad" {...field('max_players_per_team')} />
        </FloatingLabel>
      </Col>
      <Col md={3}>
        <FloatingLabel controlId="auction-base" label="Base points">
          <Form.Control type="number" min={0} step={1} placeholder="Base points" {...field('default_base_price')} />
        </FloatingLabel>
      </Col>

      <Col md={6}>
        <FloatingLabel controlId="auction-description" label="Description">
          <Form.Control as="textarea" style={{ height: '100px' }} maxLength={5000} placeholder="Description" {...field('description')} />
        </FloatingLabel>
      </Col>
      <Col md={6}>
        <FloatingLabel controlId="auction-rules" label="Rules shown to viewers">
          <Form.Control as="textarea" style={{ height: '100px' }} maxLength={5000} placeholder="Rules shown to viewers" {...field('rules')} />
        </FloatingLabel>
      </Col>
    </Row>
  )
}

type EditorProps = {
  categories: CategoryDraft[]
  onChange: (next: CategoryDraft[]) => void
  disabled?: boolean
  /** Participating teams — Icon Player pool size must match this (cricket). */
  teamCount?: number
}

export function CategoryEditor({ categories, onChange, disabled, teamCount }: EditorProps) {
  const set = (key: string, field: keyof CategoryDraft, value: string) =>
    onChange(
      categories.map((c) => {
        if (c.key !== key) return c
        const next = { ...c, [field]: value }
        if (field === 'name' && isIconCategoryName(value)) {
          next.min_per_team = '1'
          next.max_per_team = '1'
        }
        return next
      }),
    )
  const move = (index: number, delta: number) => {
    const next = [...categories]
    const [item] = next.splice(index, 1)
    next.splice(index + delta, 0, item)
    onChange(next)
  }

  return (
    <>
      {categories.some((c) => isIconCategoryName(c.name)) && (
        <p className="small text-muted mb-2">
          Icon Player is cricket-only: one per team
          {typeof teamCount === 'number' && teamCount > 0
            ? ` — keep ${teamCount} Icon Player(s) in the pool for ${teamCount} team(s).`
            : ' — pool size must equal the number of participating teams.'}
        </p>
      )}
      <Table size="sm" responsive className="align-middle mb-2">
        <thead>
          <tr>
            <th>Category</th>
            <th style={{ width: 130 }}>Base points</th>
            <th style={{ width: 100 }}>Min / team</th>
            <th style={{ width: 100 }}>Max / team</th>
            <th style={{ width: 120 }} />
          </tr>
        </thead>
        <tbody>
          {categories.length === 0 && (
            <tr>
              <td colSpan={5} className="text-muted">No categories: players are auctioned without category rules.</td>
            </tr>
          )}
          {categories.map((c, i) => {
            const isIcon = isIconCategoryName(c.name)
            return (
            <tr key={c.key}>
              <td>
                <FloatingLabel controlId={`cat-name-${c.key}`} label="Category">
                  <Form.Control maxLength={50} value={c.name} disabled={disabled} placeholder="Category"
                    aria-label="Category name" onChange={(e) => set(c.key, 'name', e.target.value)} />
                </FloatingLabel>
              </td>
              <td>
                <FloatingLabel controlId={`cat-base-${c.key}`} label="Base points">
                  <Form.Control type="number" min={0} placeholder="Base points" value={c.base_price} disabled={disabled}
                    aria-label={`${c.name} base points`} onChange={(e) => set(c.key, 'base_price', e.target.value)} />
                </FloatingLabel>
              </td>
              <td>
                <FloatingLabel controlId={`cat-min-${c.key}`} label="Min / team">
                  <Form.Control type="number" min={0} placeholder="Min / team" value={isIcon ? '1' : c.min_per_team} disabled={disabled || isIcon}
                    aria-label={`${c.name} minimum per team`} onChange={(e) => set(c.key, 'min_per_team', e.target.value)} />
                </FloatingLabel>
              </td>
              <td>
                <FloatingLabel controlId={`cat-max-${c.key}`} label="Max / team">
                  <Form.Control type="number" min={0} placeholder="Max / team" value={isIcon ? '1' : c.max_per_team} disabled={disabled || isIcon}
                    aria-label={`${c.name} maximum per team`} onChange={(e) => set(c.key, 'max_per_team', e.target.value)} />
                </FloatingLabel>
              </td>
              <td className="text-end text-nowrap">
                <Button size="sm" variant="link" className="px-1" disabled={disabled || i === 0}
                  aria-label={`Move ${c.name} up`} onClick={() => move(i, -1)}>↑</Button>
                <Button size="sm" variant="link" className="px-1" disabled={disabled || i === categories.length - 1}
                  aria-label={`Move ${c.name} down`} onClick={() => move(i, 1)}>↓</Button>
                <Button size="sm" variant="link" className="px-1 text-danger" disabled={disabled}
                  aria-label={`Remove ${c.name}`} onClick={() => onChange(categories.filter((x) => x.key !== c.key))}>✕</Button>
              </td>
            </tr>
            )
          })}
        </tbody>
      </Table>
      {!disabled && (
        <Button size="sm" variant="outline-primary"
          onClick={() => onChange([...categories, newCategory()])}>
          + Add category
        </Button>
      )}
    </>
  )
}
