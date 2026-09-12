(function setupSortAlgorithms(global) {
  function cloneItems(items) {
    return items.map((item) => ({ ...item }));
  }

  function cloneBins(bins) {
    return bins.map((bin) => cloneItems(bin));
  }

  function shouldSwapAdjacent(left, right, order) {
    return order === "desc"
      ? left.value < right.value
      : left.value > right.value;
  }

  function shouldShiftRight(previous, current, order) {
    return order === "desc"
      ? previous.value < current.value
      : previous.value > current.value;
  }

  function shouldTakeLeft(left, right, order) {
    return order === "desc"
      ? left.value >= right.value
      : left.value <= right.value;
  }

  function shouldPlaceBeforePivot(itemValue, pivotValue, order) {
    return order === "desc"
      ? itemValue > pivotValue
      : itemValue < pivotValue;
  }

  function shouldPromoteInHeap(current, candidate, order) {
    return order === "desc"
      ? candidate.value < current.value
      : candidate.value > current.value;
  }

  function isSortedOrder(left, right, order) {
    return order === "desc"
      ? left.value >= right.value
      : left.value <= right.value;
  }

  function* bubbleSort(items, order) {
    const length = items.length;

    for (let end = length - 1; end > 0; end -= 1) {
      let swapped = false;
      for (let index = 0; index < end; index += 1) {
        yield { type: "compare", indices: [index, index + 1] };
        if (shouldSwapAdjacent(items[index], items[index + 1], order)) {
          [items[index], items[index + 1]] = [items[index + 1], items[index]];
          swapped = true;
          yield { type: "swap", indices: [index, index + 1] };
        }
      }
      yield { type: "sorted", indices: [end] };
      if (!swapped) {
        const remaining = [];
        for (let index = 0; index < end; index += 1) {
          remaining.push(index);
        }
        if (remaining.length) {
          yield { type: "sorted", indices: remaining };
        }
        return;
      }
    }

    if (length > 0) {
      yield { type: "sorted", indices: [0] };
    }
  }

  function* cocktailSort(items, order) {
    let start = 0;
    let end = items.length - 1;

    while (start < end) {
      let swapped = false;

      for (let index = start; index < end; index += 1) {
        yield { type: "compare", indices: [index, index + 1] };
        if (shouldSwapAdjacent(items[index], items[index + 1], order)) {
          [items[index], items[index + 1]] = [items[index + 1], items[index]];
          swapped = true;
          yield { type: "swap", indices: [index, index + 1] };
        }
      }
      yield { type: "sorted", indices: [end] };
      end -= 1;

      if (!swapped) {
        break;
      }

      swapped = false;
      for (let index = end; index > start; index -= 1) {
        yield { type: "compare", indices: [index - 1, index] };
        if (shouldSwapAdjacent(items[index - 1], items[index], order)) {
          [items[index - 1], items[index]] = [items[index], items[index - 1]];
          swapped = true;
          yield { type: "swap", indices: [index - 1, index] };
        }
      }
      yield { type: "sorted", indices: [start] };
      start += 1;

      if (!swapped) {
        break;
      }
    }

    if (items.length > 0) {
      const sorted = [];
      for (let index = start; index <= end; index += 1) {
        sorted.push(index);
      }
      if (sorted.length) {
        yield { type: "sorted", indices: sorted };
      }
    }
  }

  function* selectionSort(items, order) {
    const length = items.length;

    for (let start = 0; start < length; start += 1) {
      let selectedIndex = start;

      for (let index = start + 1; index < length; index += 1) {
        yield { type: "compare", indices: [selectedIndex, index] };
        if (shouldSwapAdjacent(items[selectedIndex], items[index], order)) {
          selectedIndex = index;
        }
      }

      if (selectedIndex !== start) {
        [items[start], items[selectedIndex]] = [items[selectedIndex], items[start]];
        yield { type: "swap", indices: [start, selectedIndex] };
      }

      yield { type: "sorted", indices: [start] };
    }
  }

  function* insertionSort(items, order) {
    const length = items.length;

    for (let index = 1; index < length; index += 1) {
      const current = items[index];
      let position = index - 1;

      while (position >= 0) {
        yield { type: "compare", indices: [position, position + 1] };
        if (!shouldShiftRight(items[position], current, order)) {
          break;
        }
        items[position + 1] = items[position];
        yield { type: "overwrite", indices: [position, position + 1] };
        position -= 1;
      }

      items[position + 1] = current;
      if (position + 1 !== index) {
        yield { type: "overwrite", indices: [position + 1] };
      }
    }

    if (length > 0) {
      yield { type: "sorted", indices: items.map((_, index) => index) };
    }
  }

  function* gnomeSort(items, order) {
    let index = 1;

    while (index < items.length) {
      yield { type: "compare", indices: [index - 1, index] };

      if (!shouldSwapAdjacent(items[index - 1], items[index], order)) {
        index += 1;
        continue;
      }

      [items[index - 1], items[index]] = [items[index], items[index - 1]];
      yield { type: "swap", indices: [index - 1, index] };
      index = Math.max(1, index - 1);
    }

    if (items.length > 0) {
      yield { type: "sorted", indices: items.map((_, index) => index) };
    }
  }

  function* shellSort(items, order) {
    const length = items.length;
    let gap = Math.floor(length / 2);

    while (gap > 0) {
      for (let index = gap; index < length; index += 1) {
        let position = index;

        while (position >= gap) {
          yield { type: "compare", indices: [position - gap, position] };
          if (!shouldSwapAdjacent(items[position - gap], items[position], order)) {
            break;
          }
          [items[position - gap], items[position]] = [items[position], items[position - gap]];
          yield { type: "swap", indices: [position - gap, position] };
          position -= gap;
        }
      }

      gap = Math.floor(gap / 2);
    }

    if (length > 0) {
      yield { type: "sorted", indices: items.map((_, index) => index) };
    }
  }

  function* mergeSort(items, order) {
    if (items.length <= 1) {
      if (items.length === 1) {
        yield { type: "sorted", indices: [0] };
      }
      return;
    }

    const scratch = new Array(items.length);
    yield* mergeSortRange(items, scratch, 0, items.length - 1, order);

    const sorted = items.map((_, index) => index);
    yield { type: "sorted", indices: sorted };
  }

  function* mergeSortRange(items, scratch, start, end, order) {
    if (start >= end) {
      return;
    }

    const mid = Math.floor((start + end) / 2);
    yield* mergeSortRange(items, scratch, start, mid, order);
    yield* mergeSortRange(items, scratch, mid + 1, end, order);
    yield* mergeRanges(items, scratch, start, mid, end, order);
  }

  function* mergeRanges(items, scratch, start, mid, end, order) {
    let left = start;
    let right = mid + 1;
    let write = start;

    while (left <= mid && right <= end) {
      yield { type: "compare", indices: [left, right] };
      if (shouldTakeLeft(items[left], items[right], order)) {
        scratch[write] = items[left];
        left += 1;
      } else {
        scratch[write] = items[right];
        right += 1;
      }
      write += 1;
    }

    while (left <= mid) {
      scratch[write] = items[left];
      left += 1;
      write += 1;
    }

    while (right <= end) {
      scratch[write] = items[right];
      right += 1;
      write += 1;
    }

    for (let index = start; index <= end; index += 1) {
      const changed = items[index] !== scratch[index];
      items[index] = scratch[index];
      if (changed) {
        yield { type: "overwrite", indices: [index] };
      }
    }
  }

  function* quickSort(items, order) {
    if (items.length === 0) {
      return;
    }
    yield* quickSortRange(items, 0, items.length - 1, order);
  }

  function* quickSortRange(items, low, high, order) {
    if (low > high) {
      return;
    }

    if (low === high) {
      yield { type: "sorted", indices: [low] };
      return;
    }

    const pivotIndex = yield* partition(items, low, high, order);
    yield { type: "sorted", indices: [pivotIndex] };
    yield* quickSortRange(items, low, pivotIndex - 1, order);
    yield* quickSortRange(items, pivotIndex + 1, high, order);
  }

  function* heapSort(items, order) {
    let heapSize = items.length;

    for (let start = Math.floor(heapSize / 2) - 1; start >= 0; start -= 1) {
      yield* siftDown(items, start, heapSize, order);
    }

    for (let end = items.length - 1; end > 0; end -= 1) {
      [items[0], items[end]] = [items[end], items[0]];
      heapSize -= 1;
      yield { type: "swap", indices: [0, end], heapSize };
      yield { type: "sorted", indices: [end], heapSize };
      yield* siftDown(items, 0, heapSize, order);
    }

    if (items.length > 0) {
      yield { type: "sorted", indices: [0], heapSize: 0 };
    }
  }

  function* siftDown(items, start, heapSize, order) {
    let root = start;

    while (true) {
      const left = (root * 2) + 1;
      const right = left + 1;
      let selected = root;

      if (left < heapSize) {
        yield { type: "compare", indices: [selected, left], heapSize };
        if (shouldPromoteInHeap(items[selected], items[left], order)) {
          selected = left;
        }
      }

      if (right < heapSize) {
        yield { type: "compare", indices: [selected, right], heapSize };
        if (shouldPromoteInHeap(items[selected], items[right], order)) {
          selected = right;
        }
      }

      if (selected === root) {
        return;
      }

      [items[root], items[selected]] = [items[selected], items[root]];
      yield { type: "swap", indices: [root, selected], heapSize };
      root = selected;
    }
  }

  function* partition(items, low, high, order) {
    const pivotValue = items[high].value;
    let storeIndex = low;

    yield { type: "pivot", index: high };

    for (let scan = low; scan < high; scan += 1) {
      yield { type: "compare", indices: [scan, high] };
      if (shouldPlaceBeforePivot(items[scan].value, pivotValue, order)) {
        if (scan !== storeIndex) {
          [items[scan], items[storeIndex]] = [items[storeIndex], items[scan]];
          yield { type: "swap", indices: [scan, storeIndex] };
        }
        storeIndex += 1;
      }
    }

    if (storeIndex !== high) {
      [items[storeIndex], items[high]] = [items[high], items[storeIndex]];
      yield { type: "swap", indices: [storeIndex, high] };
    }

    yield { type: "clearPivot" };
    return storeIndex;
  }

  function createBucketWorkspace({ bins, labels, output, activeBin, activeItemIds, title, note, passLabel = "" }) {
    return {
      type: "bucket",
      kicker: "値の範囲",
      title,
      note,
      passLabel,
      labels,
      bins: cloneBins(bins),
      output: cloneItems(output),
      activeBin,
      activeItemIds: [...activeItemIds]
    };
  }

  function* bucketSort(items, order) {
    if (items.length === 0) return;

    const source = [...items];
    const minValue = Math.min(...source.map((item) => item.value));
    const maxValue = Math.max(...source.map((item) => item.value));
    const desiredBucketCount = Math.min(10, Math.max(4, Math.ceil(Math.sqrt(source.length))));
    const bucketCount = Math.min(maxValue - minValue + 1, desiredBucketCount);
    const bucketWidth = Math.max(1, Math.ceil((maxValue - minValue + 1) / bucketCount));
    const bins = Array.from({ length: bucketCount }, () => []);
    const labels = bins.map((_, index) => {
      const start = minValue + (index * bucketWidth);
      const end = index === bucketCount - 1 ? maxValue : Math.min(maxValue, start + bucketWidth - 1);
      return start === end ? String(start) : `${start}–${end}`;
    });
    const output = [];

    for (let index = 0; index < source.length; index += 1) {
      const item = source[index];
      const bucketIndex = Math.min(bucketCount - 1, Math.floor((item.value - minValue) / bucketWidth));
      bins[bucketIndex].push(item);
      yield {
        type: "distribution",
        reads: 1,
        writes: 1,
        indices: [index],
        workspace: createBucketWorkspace({
          bins,
          labels,
          output,
          activeBin: bucketIndex,
          activeItemIds: [item.id],
          title: `${item.value}を${labels[bucketIndex]}へ配る`,
          note: "値が収まる範囲のバケットを選び、末尾へ追加します。",
          passLabel: `${index + 1} / ${source.length}`
        })
      };
    }

    for (let bucketIndex = 0; bucketIndex < bins.length; bucketIndex += 1) {
      const bin = bins[bucketIndex];
      for (let index = 1; index < bin.length; index += 1) {
        const current = bin[index];
        let position = index - 1;

        while (position >= 0) {
          yield {
            type: "distribution",
            reads: 2,
            workspace: createBucketWorkspace({
              bins,
              labels,
              output,
              activeBin: bucketIndex,
              activeItemIds: [bin[position].id, current.id],
              title: `${labels[bucketIndex]}の中を整える`,
              note: "各バケットの中では挿入ソートを使います。",
              passLabel: `バケット ${bucketIndex + 1} / ${bucketCount}`
            })
          };
          if (!shouldShiftRight(bin[position], current, order)) {
            break;
          }
          bin[position + 1] = bin[position];
          position -= 1;
        }

        if (position + 1 !== index) {
          bin[position + 1] = current;
          yield {
            type: "distribution",
            writes: 1,
            workspace: createBucketWorkspace({
              bins,
              labels,
              output,
              activeBin: bucketIndex,
              activeItemIds: [current.id],
              title: `${current.value}をバケット内へ挿入`,
              note: "バケットの中で正しい位置へ差し込みます。",
              passLabel: `バケット ${bucketIndex + 1} / ${bucketCount}`
            })
          };
        }
      }
    }

    const bucketOrder = Array.from({ length: bucketCount }, (_, index) => index);
    if (order === "desc") bucketOrder.reverse();

    for (const bucketIndex of bucketOrder) {
      for (const item of bins[bucketIndex]) {
        const outputIndex = output.length;
        output.push(item);
        items[outputIndex] = item;
        yield {
          type: "distribution",
          writes: 1,
          writeIndices: [outputIndex],
          workspace: createBucketWorkspace({
            bins,
            labels,
            output,
            activeBin: bucketIndex,
            activeItemIds: [item.id],
            title: `${labels[bucketIndex]}から順に回収`,
            note: order === "desc" ? "大きい範囲のバケットから回収します。" : "小さい範囲のバケットから回収します。",
            passLabel: `${output.length} / ${source.length}`
          })
        };
      }
    }
  }

  function getDigitLabel(digitIndex) {
    const place = 10 ** digitIndex;
    return `${place}の位`;
  }

  function createRadixWorkspace({ bins, output, activeBin, activeItemIds, digitIndex, maxDigits, title, note, passLabel }) {
    return {
      type: "radix",
      kicker: `注目する桁: ${getDigitLabel(digitIndex)}`,
      title,
      note,
      passLabel,
      labels: Array.from({ length: 10 }, (_, index) => String(index)),
      bins: cloneBins(bins),
      output: cloneItems(output),
      activeBin,
      activeItemIds: [...activeItemIds],
      digitIndex,
      maxDigits
    };
  }

  function* radixSort(items, order) {
    if (items.length === 0) return;

    let source = [...items];
    const maxValue = Math.max(...source.map((item) => item.value));
    const maxDigits = String(maxValue).length;

    for (let digitIndex = 0; digitIndex < maxDigits; digitIndex += 1) {
      const divisor = 10 ** digitIndex;
      const bins = Array.from({ length: 10 }, () => []);

      for (let index = 0; index < source.length; index += 1) {
        const item = source[index];
        const digit = Math.floor(item.value / divisor) % 10;
        bins[digit].push(item);
        yield {
          type: "distribution",
          reads: 1,
          writes: 1,
          indices: [index],
          workspace: createRadixWorkspace({
            bins,
            output: [],
            activeBin: digit,
            activeItemIds: [item.id],
            digitIndex,
            maxDigits,
            title: `${item.value}を「${digit}」の箱へ配る`,
            note: `${getDigitLabel(digitIndex)}だけを見て、同じ数字の後ろへ追加します。`,
            passLabel: `${digitIndex + 1} / ${maxDigits}巡目`
          })
        };
      }

      const binOrder = Array.from({ length: 10 }, (_, index) => index);
      if (order === "desc") binOrder.reverse();
      const ordered = binOrder.flatMap((index) => bins[index]);
      const output = [];

      for (let index = 0; index < ordered.length; index += 1) {
        const item = ordered[index];
        output.push(item);
        items[index] = item;
        yield {
          type: "distribution",
          writes: 1,
          writeIndices: [index],
          workspace: createRadixWorkspace({
            bins,
            output,
            activeBin: Math.floor(item.value / divisor) % 10,
            activeItemIds: [item.id],
            digitIndex,
            maxDigits,
            title: `${getDigitLabel(digitIndex)}の箱を回収`,
            note: order === "desc" ? "9の箱から0の箱へ、箱の中の順序を保って回収します。" : "0の箱から9の箱へ、箱の中の順序を保って回収します。",
            passLabel: `${digitIndex + 1} / ${maxDigits}巡目`
          })
        };
      }

      source = [...ordered];
    }
  }

  function createCountingEntries(values, minValue, counts, cumulative = null) {
    return values.map((value) => ({
      value,
      count: counts[value - minValue],
      cumulative: cumulative ? cumulative[value - minValue] : null
    }));
  }

  function createCountingWorkspace({ values, minValue, maxValue, counts, cumulative, output, activeValue, title, note, passLabel }) {
    return {
      type: "counting",
      kicker: "計数配列",
      title,
      note,
      passLabel,
      counts: createCountingEntries(values, minValue, counts, cumulative),
      output: output.map((item) => item ? { ...item } : null),
      activeValue,
      activeItemIds: [],
      rangeMin: minValue,
      rangeMax: maxValue
    };
  }

  function* countingSort(items, order) {
    if (items.length === 0) return;

    const source = [...items];
    const minValue = Math.min(...source.map((item) => item.value));
    const maxValue = Math.max(...source.map((item) => item.value));
    const values = [...new Set(source.map((item) => item.value))].sort((left, right) => left - right);
    const counts = Array(maxValue - minValue + 1).fill(0);
    const output = Array(source.length).fill(null);

    for (let index = 0; index < source.length; index += 1) {
      const item = source[index];
      counts[item.value - minValue] += 1;
      yield {
        type: "distribution",
        reads: 1,
        writes: 1,
        indices: [index],
        workspace: createCountingWorkspace({
          values,
          minValue,
          maxValue,
          counts,
          cumulative: null,
          output,
          activeValue: item.value,
          title: `${item.value}の個数を1増やす`,
          note: `内部では${maxValue - minValue + 1}マスを確保し、画面には値が存在するマスだけを表示します。`,
          passLabel: `${index + 1} / ${source.length}`
        })
      };
    }

    const cumulative = Array(counts.length).fill(null);
    const valueOrder = order === "desc" ? [...values].reverse() : [...values];
    let running = 0;
    for (const value of valueOrder) {
      running += counts[value - minValue];
      cumulative[value - minValue] = running;
      yield {
        type: "distribution",
        reads: 1,
        writes: 1,
        workspace: createCountingWorkspace({
          values,
          minValue,
          maxValue,
          counts,
          cumulative,
          output,
          activeValue: value,
          title: `${value}までの出力位置を求める`,
          note: order === "desc" ? "大きい値から個数を累積し、各値の末尾位置を決めます。" : "小さい値から個数を累積し、各値の末尾位置を決めます。",
          passLabel: `累積 ${running} / ${source.length}`
        })
      };
    }

    const positions = [...cumulative];
    for (let index = source.length - 1; index >= 0; index -= 1) {
      const item = source[index];
      const countIndex = item.value - minValue;
      const outputIndex = positions[countIndex] - 1;
      output[outputIndex] = item;
      positions[countIndex] -= 1;
      yield {
        type: "distribution",
        reads: 1,
        writes: 1,
        workspace: createCountingWorkspace({
          values,
          minValue,
          maxValue,
          counts,
          cumulative,
          output,
          activeValue: item.value,
          title: `${item.value}を出力の${outputIndex + 1}番目へ置く`,
          note: "同じ値の元の順序を保つため、入力を後ろから読みます。",
          passLabel: `${source.length - index} / ${source.length}`
        })
      };
    }

    for (let index = 0; index < output.length; index += 1) {
      items[index] = output[index];
    }
  }

  function* bogoSort(items, order, random) {
    while (true) {
      let sorted = true;
      for (let index = 0; index < items.length - 1; index += 1) {
        yield { type: "compare", indices: [index, index + 1] };
        if (!isSortedOrder(items[index], items[index + 1], order)) {
          sorted = false;
          break;
        }
      }

      if (sorted) {
        return;
      }

      for (let index = items.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1));
        if (swapIndex === index) {
          continue;
        }
        [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
        yield { type: "swap", indices: [index, swapIndex] };
      }
    }
  }

  function createGenerator(name, items, { order, random = Math.random }) {
    if (order !== "asc" && order !== "desc") {
      throw new Error(`未対応の並び順です: ${order}`);
    }

    switch (name) {
      case "cocktail":
        return cocktailSort(items, order);
      case "selection":
        return selectionSort(items, order);
      case "insertion":
        return insertionSort(items, order);
      case "gnome":
        return gnomeSort(items, order);
      case "shell":
        return shellSort(items, order);
      case "merge":
        return mergeSort(items, order);
      case "quick":
        return quickSort(items, order);
      case "heap":
        return heapSort(items, order);
      case "bucket":
        return bucketSort(items, order);
      case "radix":
        return radixSort(items, order);
      case "counting":
        return countingSort(items, order);
      case "bogo":
        return bogoSort(items, order, random);
      case "bubble":
      default:
        return bubbleSort(items, order);
    }
  }

  global.SortAlgorithms = { createGenerator };
})(window);
