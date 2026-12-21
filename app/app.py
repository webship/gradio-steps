"""The test app of @webship-js/gradio-steps: a small "Tea shop desk".

Our own code, with made-up data. No model, no network call, and nothing
written outside the framework's own temporary folder: plain Python functions
behind the components, so every visit starts from the same state.

Tabs:
  Order    a form of every common input (text, number, slider, drop-down,
           box, choice), a button that prices the order, an error for a bad
           quantity, an examples block that fills the form, and a price list
           in a closed section (a table).
  Files    upload a text file, count its lines and words, and download a
           report made from it.
  Chat     a chat that echoes what it is told.
  Report   a slow job (about three seconds) that shows its progress, then
           fills a table; a warm-up job holds the one place first, so a
           report started meanwhile waits in the queue.
"""

import os
import tempfile
import time

import gradio as gr

PRODUCTS = [
    ["Green tea", "Tea", 4.5],
    ["Black tea", "Tea", 4.0],
    ["Espresso", "Coffee", 3.0],
    ["Cocoa", "Chocolate", 3.5],
]
PRICES = {name: price for name, _kind, price in PRODUCTS}
DELIVERY = {"Standard": 0.0, "Express": 5.0, "Pickup": 0.0}

def price_order(name, quantity, discount, product, gift_wrap, delivery):
    """Price an order. A quantity under 1 is refused with an error message."""
    name = (name or "").strip()
    if not name:
        raise gr.Error("Please enter a name.")
    if quantity is None or quantity < 1:
        raise gr.Error("The quantity must be at least 1.")
    if product not in PRICES:
        raise gr.Error("Please choose a product.")
    subtotal = PRICES[product] * int(quantity)
    total = subtotal * (100 - discount) / 100
    total += 2.0 if gift_wrap else 0.0
    total += DELIVERY.get(delivery, 0.0)
    wrap = ", gift wrapped" if gift_wrap else ""
    summary = f"{name}: {int(quantity)} x {product}, {discount}% off{wrap}, {delivery} delivery."
    return summary, round(total, 2)


def count_file(path):
    """Count the lines and words of an uploaded text file and write a report to download."""
    if not path:
        raise gr.Error("Please upload a text file first.")
    with open(path, encoding="utf-8", errors="replace") as handle:
        text = handle.read()
    lines = len(text.splitlines())
    words = len(text.split())
    counts = f"{lines} lines, {words} words"
    report_dir = tempfile.mkdtemp(prefix="report-")
    report = os.path.join(report_dir, "report.txt")
    with open(report, "w", encoding="utf-8") as handle:
        handle.write(f"File: {os.path.basename(path)}\nLines: {lines}\nWords: {words}\n")
    return counts, report


def echo(message, history):
    """The chat answers with what it was told."""
    return f"You said: {message}"


def warm_up():
    """A slow job of four seconds that holds the desk's one place, so a report started meanwhile waits in the queue."""
    time.sleep(4.0)
    return "Warm."


def run_report(rows, progress=gr.Progress()):
    """A slow job: one step per row, about three seconds in all, with its progress shown."""
    rows = int(rows)
    table = []
    progress(0, desc="Starting")
    for index in progress.tqdm(range(rows), desc="Reading rows"):
        time.sleep(3.0 / rows)
        table.append([index + 1, f"Row {index + 1}", (index + 1) * 10])
    return f"Done: {rows} rows read.", table


with gr.Blocks(title="Tea shop desk") as demo:
    gr.Markdown("# Tea shop desk")
    with gr.Tabs():
        with gr.Tab("Order"):
            with gr.Row():
                with gr.Column():
                    name = gr.Textbox(label="Name", placeholder="Who is the order for?")
                    quantity = gr.Number(label="Quantity", value=1, precision=0)
                    discount = gr.Slider(label="Discount (%)", minimum=0, maximum=50, step=5, value=0)
                    product = gr.Dropdown(label="Product", choices=list(PRICES), value="Green tea")
                    gift_wrap = gr.Checkbox(label="Gift wrap", value=False)
                    delivery = gr.Radio(label="Delivery", choices=list(DELIVERY), value="Standard")
                    price = gr.Button("Price the order", variant="primary")
                with gr.Column():
                    summary = gr.Textbox(label="Summary", interactive=False)
                    total = gr.Number(label="Total", interactive=False)
            gr.Examples(
                label="Sample orders",
                examples=[
                    ["Ada", 2, 10, "Black tea", True, "Express"],
                    ["Grace", 5, 0, "Espresso", False, "Pickup"],
                    ["Alan", 1, 25, "Cocoa", False, "Standard"],
                ],
                inputs=[name, quantity, discount, product, gift_wrap, delivery],
            )
            with gr.Accordion("Price list", open=False):
                gr.Dataframe(
                    value=PRODUCTS,
                    headers=["Product", "Kind", "Price"],
                    label="Products",
                    interactive=False,
                )
            price.click(
                price_order,
                inputs=[name, quantity, discount, product, gift_wrap, delivery],
                outputs=[summary, total],
            )

        with gr.Tab("Files"):
            upload = gr.File(label="Text file", file_types=[".txt", ".csv", ".md"], type="filepath")
            count = gr.Button("Count the words")
            counts = gr.Textbox(label="Counts", interactive=False)
            report_file = gr.File(label="Report", interactive=False)
            count.click(count_file, inputs=upload, outputs=[counts, report_file])

        with gr.Tab("Chat"):
            gr.ChatInterface(
                echo,
                chatbot=gr.Chatbot(label="Echo chat", height=300),
                textbox=gr.Textbox(placeholder="Type a message", label="Message", submit_btn="Send"),
                examples=["Hello", "How are you?"],
            )

        with gr.Tab("Report"):
            rows = gr.Slider(label="Rows", minimum=3, maximum=10, step=1, value=5)
            with gr.Row():
                warm = gr.Button("Warm up")
                run = gr.Button("Run the report", variant="primary")
            warmth = gr.Textbox(label="Warm-up status", interactive=False)
            status = gr.Textbox(label="Report status", interactive=False)
            results = gr.Dataframe(headers=["Number", "Name", "Value"], label="Results", interactive=False)
            # One place for both jobs: a report started during the warm-up waits in the queue.
            warm.click(warm_up, outputs=warmth, concurrency_limit=1, concurrency_id="desk")
            run.click(run_report, inputs=rows, outputs=[status, results], concurrency_limit=1, concurrency_id="desk")

demo.queue(default_concurrency_limit=1)

if __name__ == "__main__":
    demo.launch(
        server_name=os.environ.get("GRADIO_SERVER_NAME", "127.0.0.1"),
        server_port=int(os.environ.get("GRADIO_SERVER_PORT", "7860")),
        footer_links=[],
        ssr_mode=False,
        theme=gr.themes.Default(font=["system-ui", "sans-serif"], font_mono=["ui-monospace", "monospace"]),
    )
