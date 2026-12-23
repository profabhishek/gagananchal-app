<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A two-month period (Jan-Feb, Mar-Apr …) for which the admin can invite articles and poems. */
class ContributionPeriod extends Model
{
    public const TZ = 'Asia/Kolkata';

    public const MAX_TOPICS = 6;

    /** Periods shown ahead of the current one. */
    private const AHEAD = 6;

    private const HI = [1 => 'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];

    private const EN = [1 => 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    protected $fillable = ['year', 'start_month', 'is_open', 'topics', 'last_date', 'notified_at'];

    protected function casts(): array
    {
        return ['year' => 'integer', 'start_month' => 'integer', 'is_open' => 'boolean', 'topics' => 'array', 'last_date' => 'date:Y-m-d', 'notified_at' => 'datetime'];
    }

    public function contributions(): HasMany
    {
        return $this->hasMany(Contribution::class);
    }

    public static function today(): CarbonImmutable
    {
        return CarbonImmutable::now(self::TZ)->startOfDay();
    }

    public function key(): string
    {
        return sprintf('%04d-%02d', $this->year, $this->start_month);
    }

    public function label(string $lang = 'en'): string
    {
        $m = $lang === 'hi' ? self::HI : self::EN;

        return $m[$this->start_month].'–'.$m[$this->start_month + 1].' '.$this->year;
    }

    /** The two months are over (India time). */
    public function isPast(): bool
    {
        return self::today()->greaterThan(CarbonImmutable::create($this->year, $this->start_month + 1, 1, 0, 0, 0, self::TZ)->endOfMonth());
    }

    /** past: over · open: entries accepted now · closed: not opened yet, or its last date has passed */
    public function state(): string
    {
        if ($this->isPast()) {
            return 'past';
        }
        $ended = $this->last_date && self::today()->toDateString() > $this->last_date->toDateString();

        return $this->is_open && ! $ended && $this->topicList() ? 'open' : 'closed';
    }

    /** @return list<array{no:int, hi:string, en:string}> */
    public function topicList(): array
    {
        return array_values($this->topics ?? []);
    }

    /**
     * Every period from January of the current year up to a year ahead, saved or not, in order.
     *
     * @return list<self>
     */
    public static function calendar(): array
    {
        $now = self::today();
        $current = $now->setDate($now->year, intdiv($now->month - 1, 2) * 2 + 1, 1);
        $from = $now->startOfYear();
        $to = $current->addMonths(self::AHEAD * 2);
        $saved = self::whereBetween('year', [$from->year, $to->year])->get()->keyBy(fn (self $p) => $p->key());

        $out = [];
        for ($d = $from; $d->lessThanOrEqualTo($to); $d = $d->addMonths(2)) {
            $out[] = $saved->get($d->format('Y-m')) ?? new self(['year' => $d->year, 'start_month' => $d->month, 'is_open' => false, 'topics' => []]);
        }

        return $out;
    }

    public function toApi(): array
    {
        return [
            'key' => $this->key(),
            'label_hi' => $this->label('hi'),
            'label_en' => $this->label('en'),
            'state' => $this->state(),
            'last_date' => $this->last_date?->toDateString(),
            'topics' => $this->state() === 'open' ? $this->topicList() : [],
        ];
    }
}
