<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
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

    /** "अंतिम तिथि: 31 जनवरी 2027" / "Last date: 31 Jan 2027" */
    public static function lastDateText(CarbonInterface $date, string $lang): string
    {
        $month = $lang === 'hi' ? self::HI[$date->month] : substr(self::EN[$date->month], 0, 3);

        return ($lang === 'hi' ? 'अंतिम तिथि: ' : 'Last date: ').$date->day.' '.$month.' '.$date->year;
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

    /**
     * App 1.5 has no place of its own for the last date, so it goes below the topic, or beside the months when
     * the issue has no topic. Older versions do not know the topic and show "last_date" themselves.
     */
    public function toApi(): array
    {
        $date = fn (string $lang) => $this->last_date ? self::lastDateText($this->last_date, $lang) : null;
        $label = fn (string $lang) => $this->label($lang).($date($lang) && ! $this->topic_hi ? ' · '.$date($lang) : '');
        $topic = fn (string $lang, ?string $title) => $title && $date($lang) ? $title.($lang === 'hi' ? "\n" : ' · ').$date($lang) : $title; // the card has room for three lines

        return [
            'key' => $this->key(),
            'label_hi' => $label('hi'),
            'label_en' => $label('en'),
            'state' => $this->state(),
            // everything sent for this issue comes under this topic; null = any subject
            'topic_hi' => $topic('hi', $this->topic_hi),
            'topic_en' => $topic('en', $this->topic_en),
            'last_date' => $this->topic_hi ? $this->last_date?->toDateString() : null, // without a topic it is already in the label
            // app version 1.2.0 cannot send an entry without choosing a topic; newer versions ignore this
            'topics' => $this->state() === 'open' ? [['no' => 1, 'hi' => $this->topic_hi ?? 'मौलिक रचना (कोई भी विषय)', 'en' => $this->topic_en ?? 'Original work (any subject)']] : [],
        ];
    }
}
