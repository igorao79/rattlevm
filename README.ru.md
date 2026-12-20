# RattleVM

Независимый интерпретатор части синтаксиса Rust-диалекта [Rattle](https://github.com/anthropics/rattle). Он выполняет функции с числами u32, показывает байт-код и записывает ход выполнения. Контракты и доказательства AnTT не поддерживаются.

**[Открыть отладчик на шаге 1572](https://igorao79.github.io/rattlevm/#collatz-store)** · [Посмотреть четыре вложенных вызова факториала](https://igorao79.github.io/rattlevm/#factorial)

[![Перемотка цикла Коллатца до записи числа 9232](https://igorao79.github.io/rattlevm/trace.gif)](https://igorao79.github.io/rattlevm/#collatz-store)

На шаге 1572 в стеке уже лежит `9232`, а в переменной `value` ещё хранится `3077`. Нажмите стрелку вправо рядом с кнопкой воспроизведения. Инструкция `store` снимет число со стека и запишет его в переменную. Вернитесь на шаг назад, чтобы сравнить состояния.

## Без установки

Откройте [редактор](https://igorao79.github.io/rattlevm/) и нажмите RU. Можно скачать файл docs/index.html и работать без интернета. Код выполняется на вашем устройстве. Для сохранения правок скачайте файл .rt до закрытия вкладки.

## Установка на Mac

```sh
brew install igorao79/rattlevm/rattlevm
rattlevm --version
```

Для сборки из исходников на Mac, Windows и Linux нужен Rust версии 1.88 или новее.

```sh
cargo install --git https://github.com/igorao79/rattlevm.git --tag v0.1.0 --locked rattlevm
```

## Пример

Сохраните в файле double.rt функцию удвоения.

```rust
fn double(x: u32) -> u32 {
    x * 2
}
```

```sh
rattlevm run double.rt double 21
rattlevm trace double.rt double 21
```

Первая команда вернёт 42, вторая покажет ход вычисления. Команда check проверяет, принимает ли программа синтаксис и типы. Используйте доверенные исходники.

[Подключение библиотеки в Rust](README.md#embed-in-rust) · [Как предложить изменения](CONTRIBUTING.md) · [Лицензия MIT](LICENSE)
