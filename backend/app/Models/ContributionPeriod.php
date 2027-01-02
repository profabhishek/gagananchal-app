<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A two-month period (Jan-Feb, Mar-Apr …) for which the admin can invite articles and poems. */
class ContributionPeriod extends Model
{
    public const TZ = 'Asia/Kolkata';

    /** Periods shown ahead of the current one. */
    private const AHEAD = 6;

    private const HI = [1 => 'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];

    private const EN = [1 => 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    protected $fillable = ['year', 'start_month', 'is_open', 'topic_hi', 'topic_en', 'last_date', 'notified_at'];

    protected function casts(): array
    {
        return ['year' => 'integer', 'start_month' => 'integer', 'is_open' => 'boolean', 'last_date' => 'date:Y-m-d', 'notified_at' => 'datetime'];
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

        return $this->is_open && ! $ended ? 'open' : 'closed';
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
            $out[] = $saved->get($d->format('Y-m')) ?? new self(['year' => $d->year, 'start_month' => $d->month, 'is_open' => false]);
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
            // everything sent for this issue comes under this topic; null = any subject
            'topic_hi' => $this->topic_hi,
            'topic_en' => $this->topic_en,
            'last_date' => null, // ICCR does not want the last date shown in the app; entries still close on it
            // app version 1.2.0 cannot send an entry without choosing a topic; newer versions ignore this
            'topics' => $this->state() === 'open' ? [['no' => 1, 'hi' => $this->topic_hi ?? 'मौलिक रचना (कोई भी विषय)', 'en' => $this->topic_en ?? 'Original work (any subject)']] : [],
        ];
    }
}
