<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A topic on which articles and poems are invited, independent of the two-month issues. */
class ContributionTopic extends Model
{
    protected $fillable = ['title_hi', 'title_en', 'is_open', 'last_date', 'notified_at'];

    protected function casts(): array
    {
        return ['is_open' => 'boolean', 'last_date' => 'date:Y-m-d', 'notified_at' => 'datetime'];
    }

    public function contributions(): HasMany
    {
        return $this->hasMany(Contribution::class);
    }

    /** Entries are accepted now: opened by the admin and the last date (if any) has not passed. */
    public function acceptsEntries(): bool
    {
        return $this->is_open && ! ($this->last_date && ContributionPeriod::today()->toDateString() > $this->last_date->toDateString());
    }

    public function scopeAccepting(Builder $q): Builder
    {
        return $q->where('is_open', true)->where(fn ($w) => $w->whereNull('last_date')->orWhereDate('last_date', '>=', ContributionPeriod::today()->toDateString()));
    }

    public function toApi(): array
    {
        // app 1.5 has no place of its own for the last date, so it is part of the title for every version
        $date = fn (string $lang) => $this->last_date ? ' ('.ContributionPeriod::lastDateText($this->last_date, $lang).')' : '';

        return ['id' => $this->id, 'hi' => $this->title_hi.$date('hi'), 'en' => $this->title_en.$date('en'), 'last_date' => null];
    }
}
