<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * Pulls volume, issue number, period and year out of the free-text titles used on
 * iccr.gov.in, e.g. "Gagananchal Vol-49 Issue 2-3 (March-June) 2026".
 */
class IssueTitleParser
{
    private const MONTHS = [
        'january' => 1, 'february' => 2, 'februry' => 2, 'march' => 3, 'april' => 4, 'may' => 5, 'june' => 6,
        'july' => 7, 'august' => 8, 'augest' => 8, 'september' => 9, 'october' => 10, 'november' => 11, 'december' => 12,
        'jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4, 'jun' => 6, 'jul' => 7, 'aug' => 8, 'sept' => 9, 'sep' => 9,
        'oct' => 10, 'nov' => 11, 'dec' => 12,
    ];

    /** Volume 1 came out in 1978, so the volume of a year is year - 1977 (2026 = volume 49). */
    private const VOLUME_ZERO_YEAR = 1977;

    /**
     * @return array{volume:?int, issue_no:?string, period:?string, year:?int, is_special:bool, released_on:?string, start_month:?int}
     */
    public static function parse(string $title, ?string $releasedText = null, ?string $volumeColumn = null): array
    {
        $t = preg_replace('/[\s_]+/u', ' ', trim($title));

        $issueNo = null;
        if (preg_match('/\b(?:Issue|No)\.?\s*[-–:]?\s*(\d{1,2}(?:\s*[-–]\s*\d{1,2})?)\b/i', $t, $m)) {
            $issueNo = preg_replace('/\s*[-–]\s*/', '-', $m[1]);
        } elseif (preg_match('/\b(\d{1,2})(?:st|nd|rd|th)\s+(?:Edition|Volume)\b/i', $t, $m)) {
            $issueNo = $m[1];
        }

        $released = null;
        if ($releasedText && preg_match('#(\d{1,2})/(\d{1,2})/(\d{4})#', $releasedText, $m)) {
            $released = CarbonImmutable::createFromDate((int) $m[3], (int) $m[2], (int) $m[1])->toDateString();
        }

        $year = null;
        if (preg_match_all('/\b(19\d{2}|20\d{2})\b/', $t, $m)) {
            $year = (int) end($m[1]);
        } elseif ($released) {
            $year = (int) substr($released, 0, 4);
        }

        // Months, each with the year written right after it (if any): "Mar-Apr", "Jan to April", "Nov 2018- Dec 2018"
        $period = null;
        $startMonth = null;
        $names = implode('|', array_keys(self::MONTHS));
        if (preg_match_all('/\b('.$names.')\b\.?(?:[\s,]*((?:19|20)\d{2})\b)?/i', $t, $m, PREG_SET_ORDER)) {
            // "(Jan-April-May-August) No 3-4": the last pair is this issue's
            $from = count($m) >= 4 ? $m[count($m) - 2] : $m[0];
            $to = end($m);
            $startMonth = self::MONTHS[strtolower($from[1])];
            $endMonth = self::MONTHS[strtolower($to[1])];
            $fromYear = (int) ($from[2] ?? 0);
            $toYear = (int) ($to[2] ?? 0);
            if ($fromYear && $toYear && $fromYear !== $toYear) {
                // over the new year: "November 2021-February 2022", listed under the year it starts in
                $period = self::monthName($startMonth).' '.$fromYear.'-'.self::monthName($endMonth).' '.$toYear;
                $year = $fromYear;
            } else {
                $period = self::monthName($startMonth).($endMonth !== $startMonth ? '-'.self::monthName($endMonth) : '');
            }
        }

        return [
            'volume' => self::volume($t, $volumeColumn, $year),
            'issue_no' => $issueNo,
            'period' => $period,
            'year' => $year,
            'is_special' => (bool) preg_match('/special|visheshank|विशेषांक/iu', $t),
            'released_on' => $released,
            'start_month' => $startMonth,
        ];
    }

    /** The title and the table's volume column sometimes disagree; the one that fits the year wins. */
    private static function volume(string $title, ?string $column, ?int $year): ?int
    {
        $found = [];
        if (preg_match('/\bVol(?:ume)?\.?\s*[-–:]?\s*(\d{1,3})\b/i', $title, $m)) {
            $found[] = (int) $m[1];
        }
        if (preg_match_all('/\b\d{1,3}\b/', (string) $column, $m)) {
            array_push($found, ...array_map('intval', $m[0]));
        }
        if ($year && in_array($year - self::VOLUME_ZERO_YEAR, $found, true)) {
            return $year - self::VOLUME_ZERO_YEAR;
        }

        return $found[0] ?? null;
    }

    /** Chronological sort key: YYYYMM of the issue's first month (falls back to the release date). */
    public static function sortKey(?int $year, ?string $period, ?string $releasedOn): int
    {
        $month = null;
        if ($period && preg_match('/^([A-Za-z]+)/', $period, $m)) {
            $month = self::MONTHS[strtolower($m[1])] ?? null;
        }
        if ($year && $month) {
            return $year * 100 + $month;
        }
        if ($releasedOn) {
            return (int) str_replace('-', '', substr($releasedOn, 0, 7));
        }

        return $year ? $year * 100 : 0;
    }

    private static function monthName(int $n): string
    {
        return date('F', mktime(0, 0, 0, $n, 1));
    }
}
