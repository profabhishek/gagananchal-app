@if ($items->hasPages())
    <div class="pager">
        @foreach ($items->getUrlRange(max(1, $items->currentPage() - 5), min($items->lastPage(), $items->currentPage() + 5)) as $num => $url)
            @if ($num === $items->currentPage())<span class="current">{{ $num }}</span>@else<a href="{{ $url }}">{{ $num }}</a>@endif
        @endforeach
    </div>
@endif
